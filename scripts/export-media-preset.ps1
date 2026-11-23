[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$InputFile,
    [Parameter(Mandatory)][string]$OutputFile,
    [Parameter(Mandatory)][string]$Duration,
    [string]$FrameRate = '30',
    [string]$Resolution = '1080p',
    [string]$Audio = 'video-48k-stereo',
    [string]$VideoProfile,
    [string]$AudioProfile,
    [string]$CaptionFile,
    [string]$CaptionStyle,
    [double]$StartSeconds = 0,
    [switch]$PlanOnly
)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path $PSScriptRoot -Parent
$catalogPath = @('library/media-presets.json','config/media-presets.json','src/gen_audio/data/media-presets.json') |
    ForEach-Object { Join-Path $repoRoot $_ } | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $catalogPath) { throw 'Shared media preset catalog not found.' }
$catalog = Get-Content -LiteralPath $catalogPath -Raw | ConvertFrom-Json
$plan = [ordered]@{ schemaVersion = '1.0.0'; catalogSha256 = (Get-FileHash -LiteralPath $catalogPath -Algorithm SHA256).Hash.ToLowerInvariant() }
foreach ($pair in @(@('duration',$Duration),@('frameRate',$FrameRate),@('resolution',$Resolution),@('audio',$Audio))) {
    $key,$requested = $pair
    $found = @($catalog.($key+'Presets') | Where-Object id -CEQ $requested)
    if ($found.Count -ne 1) { throw "Unknown $key preset: $requested" }
    $plan[$key] = $found[0]
}
if (-not $catalog.videoProfiles) { throw 'Catalog predates video profiles; refresh it with sync-media-presets.ps1 -Write.' }
if (-not $VideoProfile) { $VideoProfile = $catalog.defaults.videoProfile }
$found = @($catalog.videoProfiles | Where-Object id -CEQ $VideoProfile)
if ($found.Count -ne 1) { throw "Unknown videoProfile preset: $VideoProfile" }
$plan.videoProfile = $found[0]
if ($AudioProfile) {
    $found = @($catalog.audioProfiles | Where-Object id -CEQ $AudioProfile)
    if ($found.Count -ne 1) { throw "Unknown audioProfile preset: $AudioProfile" }
    if ($found[0].codec -ne 'aac') { throw "MP4 export needs an aac audio profile; $AudioProfile uses $($found[0].codec)." }
    if ($PSBoundParameters.ContainsKey('Audio') -and $Audio -cne $found[0].delivery) { throw "Choose -Audio or -AudioProfile, not both." }
    $plan.audioProfile = $found[0]
    $plan.audio = @($catalog.audioPresets | Where-Object id -CEQ $found[0].delivery)[0]
}
if ($CaptionStyle -and -not $CaptionFile) { throw '-CaptionStyle needs -CaptionFile.' }
if ($CaptionFile) {
    if (-not $CaptionStyle) { $CaptionStyle = $catalog.defaults.captionStyle }
    $found = @($catalog.captionStyles | Where-Object id -CEQ $CaptionStyle)
    if ($found.Count -ne 1) { throw "Unknown captionStyle preset: $CaptionStyle" }
    $plan.captionStyle = $found[0]
    $plan.captionFile = (Resolve-Path -LiteralPath $CaptionFile).Path
}
if (-not [double]::IsFinite($StartSeconds) -or $StartSeconds -lt 0) { throw 'Invalid clip start.' }
$source = (Resolve-Path -LiteralPath $InputFile).Path
$destination = [IO.Path]::GetFullPath($OutputFile)
if ($source -eq $destination -or (Test-Path -LiteralPath $destination) -or (Test-Path -LiteralPath ($destination+'.receipt.json'))) { throw 'Export requires a new output path.' }
if ([IO.Path]::GetExtension($destination) -ne '.mp4') { throw 'Video export currently supports .mp4 only.' }
$probeText = & ffprobe -v error -show_format -show_streams -of json $source
if ($LASTEXITCODE -ne 0) { throw 'Input media probe failed.' }
$probe = $probeText | ConvertFrom-Json
if (-not @($probe.streams | Where-Object codec_type -EQ video).Count) { throw 'Input has no video stream.' }
if ($StartSeconds + $plan.duration.seconds -gt [double]$probe.format.duration + 0.1) { throw 'Source is shorter than the requested clip; no implicit looping or padding.' }
$rate = "$($plan.frameRate.numerator)/$($plan.frameRate.denominator)"
$width,$height = $plan.resolution.width,$plan.resolution.height
$filter = "scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1"
$invariant = [Globalization.CultureInfo]::InvariantCulture
if ($plan.captionStyle) {
    # SRT renders at libass PlayResY 288 scaled to frame height; caption pixel sizes are relative to a 1080-pixel short side (same as media-presets.ts captionForceStyle), so portrait frames do not get oversized captions.
    $style = $plan.captionStyle; $scale = 288 / 1080 * [Math]::Min($width,$height) / $height
    $ass = { param($hex, $alpha) '&H' + $alpha + $hex.Substring(5,2) + $hex.Substring(3,2) + $hex.Substring(1,2) }
    $force = @("FontName=$($style.fontFamily)","FontSize=$([Math]::Round($style.fontSizePx*$scale,[MidpointRounding]::AwayFromZero))","PrimaryColour=$(& $ass $style.primaryColor '00')",
        "OutlineColour=$(& $ass $style.outlineColor '00')","BackColour=$(& $ass $style.outlineColor '60')","BorderStyle=$(if ($style.box) { 3 } else { 1 })",
        "Outline=$([Math]::Round($style.outlinePx*$scale,[MidpointRounding]::AwayFromZero))",'Shadow=0',"Alignment=$(if ($style.position -eq 'top') { 8 } else { 2 })",
        "MarginV=$([Math]::Round($style.marginVerticalPx*$scale,[MidpointRounding]::AwayFromZero))") -join ','
    $subtitlePath = $plan.captionFile.Replace('\','/').Replace(':','\:').Replace("'","\'")
    $filter += ",subtitles='$subtitlePath':force_style='$force'"
}
$video = $plan.videoProfile
$videoArgs = @('-c:v',$video.encoder,'-preset',$video.preset,'-crf',[string]$video.crf,'-maxrate',"$($video.maxBitrateKbps)k",'-bufsize',"$($video.bufferKbps)k",'-pix_fmt',$video.pixelFormat)
if ($video.tag) { $videoArgs += @('-tag:v',$video.tag) }
if ($video.profile) { $videoArgs += @('-profile:v',$video.profile) }
$audioArgs = @('-c:a','aac')
if ($plan.audioProfile) {
    $loud = $plan.audioProfile
    $audioArgs = @('-af',("loudnorm=I={0}:TP={1}:LRA={2}" -f $loud.integratedLufs.ToString($invariant),$loud.truePeakDbtp.ToString($invariant),$loud.loudnessRangeLu.ToString($invariant)),'-c:a','aac','-b:a',"$($loud.bitrateKbps)k")
}
$arguments = @('-v','error','-nostdin','-n','-threads','2','-filter_threads','1','-ss',$StartSeconds.ToString($invariant),'-i',$source,
    '-t',[string]$plan.duration.seconds,'-map','0:v:0','-map','0:a:0?','-vf',$filter,'-r',$rate) + $videoArgs + $audioArgs +
    @('-ar',[string]$plan.audio.sampleRate,'-ac',[string]$plan.audio.channels,'-movflags','+faststart',$destination)
$plan.startSeconds = $StartSeconds
$plan.arguments = $arguments
$plan.operation = 'Explicit time-window export; never modifies the source.'
if ($PlanOnly) { $plan | ConvertTo-Json -Depth 8; return }
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destination)) | Out-Null
& ffmpeg @arguments
if ($LASTEXITCODE -ne 0) { throw 'Export encode failed; retain output for inspection.' }
$actualText = & ffprobe -v error -show_streams -show_format -of json $destination
if ($LASTEXITCODE -ne 0) { throw 'Output probe failed.' }
$actual = $actualText | ConvertFrom-Json
$videoStream = @($actual.streams | Where-Object codec_type -EQ video)[0]
$audioStream = @($actual.streams | Where-Object codec_type -EQ audio) | Select-Object -First 1
$fraction = $videoStream.avg_frame_rate -split '/'
$actualRate = [double]$fraction[0]/[double]$fraction[1]
$targetRate = [double]$plan.frameRate.numerator/$plan.frameRate.denominator
$hadAudio = @($probe.streams | Where-Object codec_type -EQ audio).Count -gt 0
$checks = [ordered]@{
    duration = [Math]::Abs([double]$actual.format.duration-$plan.duration.seconds) -le [Math]::Max(0.1,1/$targetRate)
    resolution = $videoStream.width -eq $width -and $videoStream.height -eq $height
    videoCodec = $videoStream.codec_name -eq $plan.videoProfile.codec
    frameRate = [Math]::Abs($actualRate-$targetRate) -lt 0.002
    audio = (-not $hadAudio) -or ($audioStream -and $audioStream.sample_rate -eq $plan.audio.sampleRate -and $audioStream.channels -eq $plan.audio.channels)
}
& ffmpeg -v error -nostdin -i $destination -f null -
$checks.fullDecode = $LASTEXITCODE -eq 0
$plan.actual = $actual
$plan.checks = $checks
$plan.passed = @($checks.Values | Where-Object { -not $_ }).Count -eq 0
$plan.sourceSha256 = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()
$plan.outputSha256 = (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash.ToLowerInvariant()
$plan | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath ($destination+'.receipt.json') -Encoding utf8
if (-not $plan.passed) { throw 'Export did not meet the selected presets; inspect the receipt.' }
Write-Output "Verified export: $destination"
