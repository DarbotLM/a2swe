[CmdletBinding()]
param([Parameter(Mandatory)][string]$GenAudioRoot,[string]$YumlogRoot,[switch]$Write)
$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path $PSScriptRoot -Parent) 'library/media-presets.json'
$catalog = Get-Content -LiteralPath $source -Raw | ConvertFrom-Json
$hash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash

# Gen-Audio owns the agent voice blends; every agentPresets entry must mirror one exactly. Gen-Audio-only persona blends are reported, not required.
$genRoot = (Resolve-Path -LiteralPath $GenAudioRoot).Path
$agentDir = Join-Path $genRoot 'voices/agents'
$genCatalog = Get-Content -LiteralPath (Join-Path $agentDir 'catalog.json') -Raw | ConvertFrom-Json
$genVoices = @{}
foreach ($file in $genCatalog.voices) {
    $voice = Get-Content -LiteralPath (Join-Path $agentDir $file) -Raw | ConvertFrom-Json
    $genVoices[$voice.id] = $voice
}
$problems = [Collections.Generic.List[string]]::new()
foreach ($preset in $catalog.agentPresets) {
    $voice = $genVoices[$preset.genAudioVoiceId]
    if (-not $voice) { $problems.Add("$($preset.id): Gen-Audio has no voice $($preset.genAudioVoiceId)"); continue }
    if ($voice.framework -cne $preset.engine) { $problems.Add("$($preset.id): engine $($preset.engine) vs Gen-Audio framework $($voice.framework)") }
    if ($voice.g2p -cne $preset.g2p) { $problems.Add("$($preset.id): g2p $($preset.g2p) vs Gen-Audio $($voice.g2p)") }
    if ([Math]::Abs([double]$voice.params.speed - [double]$preset.speed) -gt 1e-6) { $problems.Add("$($preset.id): speed $($preset.speed) vs Gen-Audio $($voice.params.speed)") }
    $theirs = @($voice.params.blend | ForEach-Object { '{0}={1:0.######}' -f $_.voice_id, [double]$_.weight } | Sort-Object)
    $ours = @($preset.blend | ForEach-Object { '{0}={1:0.######}' -f $_.voiceId, [double]$_.weight } | Sort-Object)
    if (($theirs -join ',') -cne ($ours -join ',')) { $problems.Add("$($preset.id): blend $($ours -join ',') vs Gen-Audio $($theirs -join ',')") }
}
$unmirrored = @($genVoices.Keys | Where-Object { -not @($catalog.agentPresets | Where-Object genAudioVoiceId -CEQ $_).Count } | Sort-Object)
if ($problems.Count) { throw ("Agent preset drift against Gen-Audio voices/agents:`n" + ($problems -join "`n")) }
Write-Output "Verified $(@($catalog.agentPresets).Count) agent presets against Gen-Audio voices/agents ($($genVoices.Count) blends; Gen-Audio only: $($unmirrored -join ', '))."

if ($YumlogRoot) {
    $destination = Join-Path (Resolve-Path -LiteralPath $YumlogRoot).Path 'config/media-presets.json'
    if ($Write) { Copy-Item -LiteralPath $source -Destination $destination }
    if (-not (Test-Path -LiteralPath $destination) -or (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash -ne $hash) { throw "Preset catalog drift: $destination" }
    Write-Output "Verified identical catalog in a2swe and Yumlog: $hash"
}
