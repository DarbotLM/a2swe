[CmdletBinding()]
param(
 [string]$RepoRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).ProviderPath,
 [Parameter(Mandatory)][string]$DesktopExe,
 [Parameter(Mandatory)][string]$OutDirectory,
 [string]$SourceRevision,
 [string]$CompanionManifest,
 [string]$PluginPayloadDirectory,
 [ValidateSet('Release','Debug')][string]$Configuration='Release',
 [string]$DotnetPath = $(if ($env:A2SWE_DOTNET) { $env:A2SWE_DOTNET } else { 'dotnet' })
)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'packaging/cef-runtime.ps1')
$root=(Resolve-Path -LiteralPath $RepoRoot).ProviderPath
$desktop=(Resolve-Path -LiteralPath $DesktopExe).ProviderPath
$desktopDirectory = Split-Path -Parent $desktop
$desktopRuntime = @(Get-CefRuntimePayload $desktopDirectory)
$package=Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
$version=[string]$package.version
[xml]$pluginDefinition=Get-Content -LiteralPath (Join-Path $root 'apps\native\A2swe.Plugin\A2swe.Plugin.csproj') -Raw
if(-not $PluginPayloadDirectory){$PluginPayloadDirectory=Join-Path $root "apps\native\A2swe.Plugin\bin\$Configuration\$($pluginDefinition.Project.PropertyGroup.TargetFramework)\$($pluginDefinition.Project.PropertyGroup.RuntimeIdentifier)\publish"}
$pluginDirectory=(Resolve-Path -LiteralPath $PluginPayloadDirectory).ProviderPath
if(-not(Test-Path -LiteralPath (Join-Path $pluginDirectory 'A2swe.Plugin.exe'))){throw 'Published native plugin worker is required for release package parity.'}
if((Get-Item -LiteralPath (Join-Path $pluginDirectory 'A2swe.Plugin.exe')).VersionInfo.ProductVersion -notmatch ('^'+[regex]::Escape($version)+'(?:\.\d+)?(?:\+.*)?$')){throw 'Native plugin worker version differs from the framework.'}
if(@(Get-ChildItem -LiteralPath $pluginDirectory -Directory | Where-Object {Get-ChildItem -LiteralPath $_.FullName -Recurse -File}).Count){throw 'Unexpected nested publish dependencies require an explicit package layout.'}
$pluginFiles=@(Get-ChildItem -LiteralPath $pluginDirectory -File | Where-Object {$_.Extension -ne '.pdb'} | Sort-Object Name)
if($pluginFiles.Name -contains 'a2swe.exe'){throw 'Native plugin payload cannot replace the desktop package executable.'}
$project=Join-Path $root 'apps/native/A2swe.Plugin/A2swe.Plugin.csproj'
[xml]$projectXml=Get-Content -LiteralPath $project -Raw
$framework=[string]$projectXml.Project.PropertyGroup.TargetFramework
$runtime=[string]$projectXml.Project.PropertyGroup.RuntimeIdentifier
if($framework -notmatch '^net(\d+)\.0-windows$'){throw 'Unsupported native plugin SDK target framework.'}
$packageFramework="net$($Matches[1]).0-windows10.0.19041.0"
if([string]$projectXml.Project.PropertyGroup.Version -ne $version -or [string]$projectXml.Project.PropertyGroup.PackageId -ne 'A2swe.Plugin'){throw 'Native plugin SDK package identity/version differs from the framework.'}
$desktopVersion=(Get-Item -LiteralPath $desktop).VersionInfo.ProductVersion
if($desktopVersion -notmatch ('^'+[regex]::Escape($version)+'(?:\.\d+)?(?:\+.*)?$')){throw 'Desktop payload version differs from the framework.'}
if(-not $SourceRevision){
 if(Test-Path -LiteralPath (Join-Path $root '.git')){
  $SourceRevision=(& git -C $root rev-parse HEAD).Trim()
  $packageInputs = @(
      'apps/desktop', 'apps/native', 'packages/core/src', 'packages/core/schemas',
      'library/assets/speech/voice-profiles.json', 'library/media-presets.json', 'library/integrations/copilot/*.types.ts',
      'package.json', 'package-lock.json', 'tsconfig.json', '.npmrc', '.cargo', 'rust-toolchain*',
      'global.json', 'Directory.Build.*', 'Directory.Packages.props', 'NuGet.Config', 'THIRD_PARTY_NOTICES.md',
      'scripts/toolbox.ps1', 'scripts/build-native-webview.ps1', 'scripts/prepare-plugin-payload.ps1',
      'scripts/package-plugin-nuget.ps1', 'scripts/packaging'
  )
  $changedInputs = & git -C $root status --porcelain --untracked-files=all -- @packageInputs
  if ($LASTEXITCODE -ne 0) { throw 'Could not verify the package source revision.' }
  if ($changedInputs) { $SourceRevision += '-working-tree' }
 }
 elseif(Test-Path -LiteralPath (Join-Path $root 'SOURCE_MANIFEST.json')){$SourceRevision=(Get-Content -LiteralPath (Join-Path $root 'SOURCE_MANIFEST.json') -Raw | ConvertFrom-Json).revision}
 else{$SourceRevision='source-distribution'}
}
$destination=[IO.Path]::GetFullPath($OutDirectory)
[IO.Directory]::CreateDirectory($destination)|Out-Null
$staging=Join-Path $destination ('staging-'+[guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($staging)|Out-Null
$offlineFeed=Join-Path $staging 'empty-restore-source';[IO.Directory]::CreateDirectory($offlineFeed)|Out-Null
function Hash-ReleaseFile([string]$Path){[ordered]@{name=[IO.Path]::GetFileName($Path);bytes=(Get-Item -LiteralPath $Path).Length;sha256=(Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()}}
# Native plugin components are framework-only project references; the empty feed proves packaging has no implicit external restore.
& $DotnetPath build $project -c $Configuration -r $runtime --nologo '-p:NuGetAudit=false' ("-p:RestoreSources=$offlineFeed")
if($LASTEXITCODE -ne 0){throw 'Native plugin SDK build failed.'}
$sdkDirectory=Join-Path (Split-Path -Parent $project) "bin\$Configuration\$framework\$runtime"
$sdkNames=@('A2swe.Codecs','A2swe.Pipeline','A2swe.Protocol','A2swe.Runtime','A2swe.Plugin.Copilot','A2swe.Plugin.Desktop','A2swe.Plugin.GenAudio','A2swe.Plugin.WinForms','A2swe.Plugin.WinGpu','A2swe.Plugin.Yumlog','A2swe.Plugin')
$sdkFiles=@()
foreach($name in $sdkNames){
 $assembly=Join-Path $sdkDirectory "$name.dll"
 if(-not(Test-Path -LiteralPath $assembly)){throw "Native plugin SDK assembly is missing: $assembly"}
 if([Reflection.AssemblyName]::GetAssemblyName($assembly).Version.ToString() -ne "$version.0"){throw "Native plugin SDK assembly version differs for $name."}
 $sdkFiles+=Hash-ReleaseFile $assembly
 $documentation=[IO.Path]::ChangeExtension($assembly,'.xml')
 if(Test-Path -LiteralPath $documentation){$sdkFiles+=Hash-ReleaseFile $documentation}
}
$fsharpCore=Join-Path $sdkDirectory 'FSharp.Core.dll'
if(-not(Test-Path -LiteralPath $fsharpCore)){throw "Native F# runtime assembly is missing: $fsharpCore"}
$sdkFiles+=Hash-ReleaseFile $fsharpCore
$companion=if($CompanionManifest){Get-Content -LiteralPath $CompanionManifest -Raw | ConvertFrom-Json}else{$null}
foreach($artifact in @($companion)){
 if($artifact -and ($artifact.kind -notin @('release-exe','nsis-setup','msix') -or $artifact.name -ne [IO.Path]::GetFileName([string]$artifact.name) -or $artifact.sha256 -notmatch '^[a-fA-F0-9]{64}$' -or $artifact.bytes -le 0)){throw 'Companion artifact metadata must contain a supported kind, basename, size and SHA256 only.'}
}
$companion=@($companion | Where-Object {$_} | ForEach-Object {[ordered]@{kind=[string]$_.kind;name=[string]$_.name;bytes=[long]$_.bytes;sha256=([string]$_.sha256).ToLowerInvariant()}})
$schemas=@(Get-ChildItem -LiteralPath (Join-Path $root 'packages/core/schemas') -File -Filter '*.json' | Sort-Object Name | ForEach-Object {Hash-ReleaseFile $_.FullName})
$pluginPayload=@($pluginFiles | ForEach-Object {Hash-ReleaseFile $_.FullName})
$manifest=[ordered]@{schemaVersion='2.0';packageId='A2swe.Plugin';version=$version;sourceRevision=$SourceRevision;createdUtc=[DateTimeOffset]::UtcNow.ToString('o');targetFramework=$framework;portableFramework='net11.0';packageFramework=$packageFramework;runtime=$runtime;protocols=@('agent-plugins/1.0','acp/1','activity/1.0','yumlog-studio-card/1.0');sdk=$sdkFiles;desktop=Hash-ReleaseFile $desktop;pluginPayload=$pluginPayload;desktopRuntime=$desktopRuntime;schemas=$schemas;desktopProductVersion=$desktopVersion;nodeRequired=$false;restoreHasSideEffects=$false;nugetSignature='not-configured';companions=$companion}
$manifestPath=Join-Path $staging 'release-manifest.json'
[IO.File]::WriteAllText($manifestPath,($manifest | ConvertTo-Json -Depth 10)+"`n",[Text.UTF8Encoding]::new($false))
$values=@{VERSION=$version;REVISION=$SourceRevision;DESKTOP_EXE=$desktop;MANIFEST=$manifestPath;PROPS=(Join-Path $PSScriptRoot 'packaging/A2swe.Plugin.props');README=(Join-Path $PSScriptRoot 'packaging/NUGET-README.md');NOTICES=(Join-Path $root 'THIRD_PARTY_NOTICES.md');SCHEMAS=(Join-Path $root 'packages/core/schemas')}
$template=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'packaging/A2swe.Plugin.nuspec') -Raw
$template=$template.Replace('@FRAMEWORK@',$packageFramework)
$portableSdkNames=@('A2swe.Codecs','A2swe.Pipeline','A2swe.Protocol','A2swe.Runtime','A2swe.Plugin.Copilot','A2swe.Plugin.Desktop','A2swe.Plugin.GenAudio','A2swe.Plugin.Yumlog')
$portableSdkPackageFiles=@($portableSdkNames | ForEach-Object {
 $name=$_
 $entries=@('<file src="'+[Security.SecurityElement]::Escape((Join-Path $sdkDirectory "$name.dll"))+'" target="lib/net11.0/'+$name+'.dll" />')
 $xml=Join-Path $sdkDirectory "$name.xml"
 if(Test-Path -LiteralPath $xml){$entries+='<file src="'+[Security.SecurityElement]::Escape($xml)+'" target="lib/net11.0/'+$name+'.xml" />'}
 $entries
}) -join "`n    "
$portableSdkPackageFiles += "`n    <file src=`"" + [Security.SecurityElement]::Escape($fsharpCore) + "`" target=`"lib/net11.0/FSharp.Core.dll`" />"
$windowsSdkPackageFiles=@($sdkNames | ForEach-Object {
 $name=$_
 $entries=@('<file src="'+[Security.SecurityElement]::Escape((Join-Path $sdkDirectory "$name.dll"))+'" target="lib/@FRAMEWORK@/'+$name+'.dll" />')
 $xml=Join-Path $sdkDirectory "$name.xml"
 if(Test-Path -LiteralPath $xml){$entries+='<file src="'+[Security.SecurityElement]::Escape($xml)+'" target="lib/@FRAMEWORK@/'+$name+'.xml" />'}
 $entries
}) -join "`n    "
$windowsSdkPackageFiles += "`n    <file src=`"" + [Security.SecurityElement]::Escape($fsharpCore) + "`" target=`"lib/@FRAMEWORK@/FSharp.Core.dll`" />"
$template=$template.Replace('@PORTABLE_SDK_FILES@',$portableSdkPackageFiles)
$template=$template.Replace('@WINDOWS_SDK_FILES@',$windowsSdkPackageFiles.Replace('@FRAMEWORK@',$packageFramework))
foreach($key in $values.Keys){$template=$template.Replace("@$key@",[Security.SecurityElement]::Escape([string]$values[$key]))}
$schemaFiles=@(Get-ChildItem -LiteralPath $values.SCHEMAS -File -Filter '*.json' | ForEach-Object {'<file src="'+[Security.SecurityElement]::Escape($_.FullName)+'" target="schemas/'+$_.Name+'" />'}) -join "`n    "
$template=$template.Replace('@SCHEMA_FILES@',$schemaFiles)
$payloadFiles=@($pluginFiles | ForEach-Object {'<file src="'+[Security.SecurityElement]::Escape($_.FullName)+'" target="tools/win-x64/'+$_.Name+'" />'}) -join "`n    "
$runtimeFiles = @($desktopRuntime | ForEach-Object {
    $source = [Security.SecurityElement]::Escape((Get-DesktopPayloadSource $desktopDirectory $_.path))
    '<file src="' + $source + '" target="tools/win-x64/' + [Security.SecurityElement]::Escape($_.path) + '" />'
}) -join [Environment]::NewLine
$template=$template.Replace('@NATIVE_PAYLOAD_FILES@',($payloadFiles + [Environment]::NewLine + $runtimeFiles))
$nuspec=Join-Path $staging 'A2swe.Plugin.nuspec'
[IO.File]::WriteAllText($nuspec,$template,[Text.UTF8Encoding]::new($false))
& $DotnetPath pack $project --no-build --no-restore -c $Configuration -r $runtime --nologo '-p:NuGetAudit=false' ("-p:NuspecFile=$nuspec") --output $destination
if($LASTEXITCODE -ne 0){throw 'Native NuGet package generation failed.'}
$archive=Join-Path $destination "A2swe.Plugin.$version.nupkg"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::OpenRead($archive)
try{
 $expectedFiles=@($manifest.sdk | ForEach-Object {
  $portable=$_.name -eq 'FSharp.Core.dll' -or [IO.Path]::GetFileNameWithoutExtension($_.name) -in $portableSdkNames
  @(@{Name="lib/$packageFramework/$($_.name)";Hash=$_.sha256}) + $(if($portable){@(@{Name="lib/net11.0/$($_.name)";Hash=$_.sha256})}else{@()})
 })
 $expectedFiles+=@{Name='tools/win-x64/a2swe.exe';Hash=$manifest.desktop.sha256}
 $expectedFiles+=@($schemas | ForEach-Object {@{Name=('schemas/'+$_.name);Hash=$_.sha256}})
 $expectedFiles+=@($pluginPayload | ForEach-Object {@{Name=('tools/win-x64/'+$_.name);Hash=$_.sha256}})
 $expectedFiles+=@($desktopRuntime | ForEach-Object {@{Name=('tools/win-x64/'+$_.path);Hash=$_.sha256}})
 foreach($expected in $expectedFiles){
  $entry=$zip.GetEntry($expected.Name);if(-not $entry){throw ('NuGet payload missing '+$expected.Name)}
  $stream=$entry.Open();$algorithm=[Security.Cryptography.SHA256]::Create()
  try{$actual=[BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-','').ToLowerInvariant()}finally{$stream.Dispose();$algorithm.Dispose()}
  if($actual -ne $expected.Hash){throw ('NuGet payload bytes differ: '+$expected.Name)}
 }
 if(-not $zip.GetEntry('build/A2swe.Plugin.props') -or -not $zip.GetEntry('schemas/plugin-1.0.schema.json')){throw 'NuGet plugin SDK properties/contracts are missing.'}
}finally{$zip.Dispose()}
Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $destination "A2swe.Plugin.$version.release-manifest.json") -Force
$digest=(Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText("$archive.sha256","$digest  $([IO.Path]::GetFileName($archive))`n",[Text.UTF8Encoding]::new($false))
[pscustomobject]@{package=$archive;version=$version;sha256=$digest;bytes=(Get-Item -LiteralPath $archive).Length;sdkFiles=$manifest.sdk.Count;desktopSha256=$manifest.desktop.sha256;sourceRevision=$SourceRevision}|ConvertTo-Json

$stagingItem = Get-Item -LiteralPath $staging -Force
$destinationPrefix = [IO.Path]::GetFullPath($destination).TrimEnd('\') + '\'
if (-not $stagingItem.FullName.StartsWith($destinationPrefix, [StringComparison]::OrdinalIgnoreCase) -or
    ($stagingItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected NuGet staging path.' }
Remove-Item -LiteralPath $stagingItem.FullName -Recurse -Force
