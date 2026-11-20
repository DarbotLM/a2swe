[CmdletBinding()]
param([Parameter(Mandatory)][string]$GenAudioRoot,[Parameter(Mandatory)][string]$YumlogRoot,[switch]$Write)
$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path $PSScriptRoot -Parent) 'library/media-presets.json'
$genRoot = (Resolve-Path -LiteralPath $GenAudioRoot).Path
$yumRoot = (Resolve-Path -LiteralPath $YumlogRoot).Path
$destinations = @((Join-Path $genRoot 'src/gen_audio/data/media-presets.json'),(Join-Path $genRoot 'apps/desktop/src/media-presets.json'),(Join-Path $yumRoot 'config/media-presets.json'))
$hash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
foreach ($destination in $destinations) {
    if ($Write) { Copy-Item -LiteralPath $source -Destination $destination }
    if (-not (Test-Path -LiteralPath $destination) -or (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash -ne $hash) { throw "Preset catalog drift: $destination" }
}
Write-Output "Verified identical catalog in a2swe, Gen-Audio Python/desktop, and Yumlog: $hash"
