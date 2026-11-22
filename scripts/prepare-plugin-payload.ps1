[CmdletBinding()]
param(
 [string]$RepoRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).ProviderPath,
 [Parameter(Mandatory)][string]$OutDirectory,
 [string]$DotnetPath = $(if ($env:A2SWE_DOTNET) { $env:A2SWE_DOTNET } else { 'dotnet' })
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath $RepoRoot).ProviderPath
$destination=[IO.Path]::GetFullPath($OutDirectory)
[IO.Directory]::CreateDirectory($destination)|Out-Null
$project=Join-Path $root 'apps/native/A2swe.Plugin/A2swe.Plugin.csproj'
if(-not(Test-Path -LiteralPath $project)){throw 'Native plugin source project is missing.'}
$version=[string](Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw|ConvertFrom-Json).version
[xml]$definition=Get-Content -LiteralPath $project -Raw
if([string]$definition.Project.PropertyGroup.Version -ne $version){throw 'Native plugin and framework versions differ.'}
$framework=[string]$definition.Project.PropertyGroup.TargetFramework
$runtime=[string]$definition.Project.PropertyGroup.RuntimeIdentifier
if($framework -notmatch '^net\d+\.0-windows$' -or $runtime -notin 'win-x64','win-arm64'){throw 'Unsupported native plugin target.'}
$publish=Join-Path (Split-Path -Parent $project) "bin\Release\$framework\$runtime\publish"
if(Test-Path -LiteralPath $publish){Remove-Item -LiteralPath $publish -Recurse -Force}
& $DotnetPath publish $project -c Release -r $runtime --self-contained true --nologo '-p:PublishSingleFile=true' '-p:IncludeNativeLibrariesForSelfExtract=true' '-p:NuGetAudit=false' --output $publish
if($LASTEXITCODE -ne 0){throw 'Native plugin worker publish failed.'}
$worker=Join-Path $publish 'A2swe.Plugin.exe'
if(-not(Test-Path -LiteralPath $worker)){throw 'Native plugin executable missing after publish.'}
if((Get-Item -LiteralPath $worker).VersionInfo.ProductVersion -notmatch ('^'+[regex]::Escape($version)+'(?:\.\d+)?(?:\+.*)?$')){throw 'Published plugin worker version differs from the framework.'}
if(@(Get-ChildItem -LiteralPath $publish -Directory | Where-Object {Get-ChildItem -LiteralPath $_.FullName -Recurse -File}).Count){throw 'Unexpected nested native publish dependencies: single-file plugin packaging must be explicit.'}
# Each publish file is mapped explicitly; development cargo builds never reference this generated configuration.
$payload=@(Get-ChildItem -LiteralPath $publish -File | Where-Object {$_.Extension -ne '.pdb'} | Sort-Object Name)
if(-not $payload.Count){throw 'Native plugin publish inventory is empty.'}
$resources=[ordered]@{}
$files=@($payload | ForEach-Object {
 $resources[$_.FullName.Replace('\','/')]='./'+$_.Name
 [ordered]@{name=$_.Name;bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}
})
$configuration=Join-Path $destination 'tauri-native-resources.json'
[IO.File]::WriteAllText($configuration,([ordered]@{bundle=[ordered]@{resources=$resources}}|ConvertTo-Json -Depth 8)+"`n",[Text.UTF8Encoding]::new($false))
$manifest=Join-Path $destination 'plugin-payload.json'
[IO.File]::WriteAllText($manifest,([ordered]@{schemaVersion='1.0.0';version=$version;runtime=$runtime;targetFramework=$framework;selfContained=$true;nodeRequired=$false;files=$files}|ConvertTo-Json -Depth 8)+"`n",[Text.UTF8Encoding]::new($false))
[pscustomobject]@{worker=$worker;publishDirectory=$publish;tauriConfig=$configuration;manifest=$manifest;files=$files}|ConvertTo-Json -Depth 8
