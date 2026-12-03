#Requires -Version 7.2
<#
.SYNOPSIS
a2swe Windows toolbox: dependencies, uprev, and production Tauri build
(native NSIS .exe, MSI, MSIX and NuGet), install, launch and verify, with full logging.

.DESCRIPTION
One entry point for the Windows release workflow of the a2swe desktop app
(apps/desktop, Tauri 2). Modeled on DarbotLM/clippyclaw scripts
(Invoke-ClippyClawTauriNative.ps1 / clippyclaw.ps1): timestamped line log plus
PowerShell transcript, explicit exit-code checks on every external command,
deterministic stop of running instances before install/launch, and a final
verification of the installed, running build.

Steps (run in this order when -Step All, the default):
  Deps     Install/upgrade latest stable PowerShell, uv, .NET SDK, Node and npm,
           plus Git, Python (latest stable by default,
           with a python3 alias), FFmpeg/FFprobe, Rust/cargo, the MSVC desktop toolchain and the
           Windows SDK packaging tools (makeappx, signtool). The toolbox uses
           official Node archives and WinGet for missing system tools. The renderer
           uses the separate Python version and speech lock in template/.
           Windows renderer packages are built from verified fork source with the active gh login.
  Clean    Stops running a2swe instances, removes node_modules (root, docs,
           Copilot integration, desktop), apps/desktop/dist and the whole
           apps/desktop/src-tauri/target tree. npm uses a persistent
           cache under .a2swe/toolbox, retained between builds. Cargo reuses
           the configured registry cache; Clean explicitly removes its release target.
  Uprev    Bumps the version (default: patch) in every version source and keeps
           them in sync: package.json / package-lock.json (root + packages/core),
           packages/core/package.json, apps/desktop package.json + lock,
           library/integrations/copilot package.json + lock, Cargo.toml,
           Cargo.lock (a2swe-desktop entry), tauri.conf.json,
           library/plugins/a2swe/plugin.json and the MCP server version.
  Gate     Mirrors .github/workflows (core-validate + product-docs-validate):
           npm ci, contracts:check, build (typecheck), npm test, Copilot
           integration ci/typecheck/test, docs ci/typecheck/build (skip with
           -SkipDocs). Fails on any red step.
  Build    npm ci for apps/desktop, then `tauri build --ci --bundles nsis,msi`
           (release, custom-protocol) -> NSIS setup .exe and MSI, then runs Package.
  NativeBuild Builds the same React frontend using verified standalone esbuild,
           publishes the native .NET worker and uses latest stable official cargo-tauri
           to create NSIS, MSIX and NuGet without Node/npm or cached dist.
           Does not install, launch or stop apps.
  Package  Packs a native MSIX plus the A2swe.Plugin SDK and A2swe.Desktop
           NuGet packages from the current release binary. The installers and
           packages are signed alongside the NSIS and MSI installers when
           -CertificateThumbprint
           is given (an existing cert
           in your store); otherwise it is an unsigned package whose publisher
           carries the Windows unsigned-package OID, installable with
           Add-AppxPackage -AllowUnsigned (Developer Mode). The toolbox never
           creates, imports or trusts certificates.
  NuGet    Packs the actual native .NET protocol client, matching desktop
           executable, contracts and integrity manifest; no publication or install.
  Install  Installs the NSIS .exe silently per-user (default) or the MSIX
           (-InstallKind Msix). Upgrades in place; no side-by-side copies.
  Launch   Starts the installed app; -NativeOnly selects the native backend without Node.
  HostUpgrade Installs verified latest stable host tools side-by-side under LOCALAPPDATA.
           Does not replace a shared machine installation or terminate existing shells.
           A2SWE_PWSH, A2SWE_UV, A2SWE_DOTNET, A2SWE_NODE and A2SWE_NPM identify them.
  FrameworkUpgrade Resolves current Mermaid, ELK, Tauri, canvas and .NET frameworks,
           updates source manifests, then builds them. Marp follows -MarpChannel (next).
           Installed versions/checksums are receipts, not fixed upgrade constraints.
  AgentSync Fast-forwards .copilot\agents from DarbotLM/agents; preserves local changes
           and divergent history. Deps includes it unless -SkipAgentSync is explicit.
  Workspace Registers this verified source workspace for installed Start-menu launches.
           Also runs automatically after a successful Install. No downloads or app restart.
  Verify   Process alive, main window "a2swe native console" visible and
           responding, installed exe ProductVersion and registry/Appx version
           equal the repo version, artifacts SHA256 written to the log.

Exit codes: 0 ok, 1 unexpected error, 2 dependency needs user action,
3 gate failed, 4 build/package failed, 5 install failed, 6 launch/verify failed.

.EXAMPLE
pwsh -File .\scripts\toolbox.ps1                       # full release run, patch uprev
.EXAMPLE
pwsh -File .\scripts\toolbox.ps1 -Step Node -NoUprev -RepoRoot G:\a2swe
.EXAMPLE
pwsh -File $env:TEMP\a2swe-toolbox.ps1 -Step Node -RepoRoot G:\a2swe -RepoUrl https://github.com/DarbotLM/a2swe.git
.EXAMPLE
pwsh -File .\scripts\toolbox.ps1 -Step Deps            # just install/verify dependencies
.EXAMPLE
pwsh -File .\scripts\toolbox.ps1 -Step RenderDeps      # retry the locked narration environment
.EXAMPLE
pwsh -File .\scripts\toolbox.ps1 -NoUprev -SkipDocs    # rebuild current version
.EXAMPLE
pwsh -File .\scripts\toolbox.ps1 -Step Install,Launch,Verify -InstallKind Msix
#>
[CmdletBinding()]
param(
    [string[]]$Step = @('All'),

    [ValidateSet('Patch', 'Minor', 'Major')]
    [string]$Bump = 'Patch',
    [string]$Version,
    [switch]$NoUprev,

    [ValidatePattern('^(latest|\d+\.\d+(\.\d+)?)$')]
    [string]$PythonVersion = 'latest',
    [ValidatePattern('^(latest|\d+\.\d+\.\d+)$')]
    [string]$NodeVersion = 'latest',

    [ValidateSet('Nsis', 'Msix')]
    [string]$InstallKind = 'Nsis',
    [ValidateRange(0, 65535)]
    [int]$MsixRevision = 0,
    [ValidatePattern('^[A-Fa-f0-9]{40}$')]
    [string]$CertificateThumbprint,
    [string]$TimestampUrl = 'http://timestamp.digicert.com',

    [switch]$SkipDocs,
    [switch]$SkipClean,
    [switch]$SkipRenderDeps,
    [switch]$NativeOnly,
    [string]$KokoroOnnxModel,
    [switch]$IncludeGenaidAudio,
    [int]$LaunchTimeoutSeconds = 60,

    [string]$RepoRoot,
    [string]$CheckoutPath,
    [string]$RepoUrl = 'https://github.com/DarbotLM/a2swe.git',
    [string]$RepoRef = 'main',
    [string]$AgentsRepoUrl = 'https://github.com/DarbotLM/agents.git',
    [string]$AgentsPath = (Join-Path $env:USERPROFILE '.copilot\agents'),
    [switch]$SkipAgentSync,
    [ValidateSet('latest', 'next')]
    [string]$MarpChannel = 'next',
    [string]$LogRoot = (Join-Path $env:LOCALAPPDATA 'a2swe\toolbox\logs'),
    [switch]$Help
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
Set-StrictMode -Version 3.0
if ($Help) { Get-Help $PSCommandPath -Detailed; return }

function Register-A2sweWorkspace {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][string]$RepoRoot,
        [string]$RegistrationPath,
        [string]$NodePath
    )
    $root = (Resolve-Path -LiteralPath $RepoRoot -ErrorAction Stop).ProviderPath
    $required = @('package.json', 'packages/core/bin/a2swe.mjs', 'packages/core/schemas/contracts.schema.json',
        'library/integrations/copilot/desktop.ts', 'library/integrations/copilot/package.json',
        'apps/desktop/src-tauri/tauri.conf.json', 'scripts/toolbox.ps1')
    foreach ($relative in $required) {
        if (-not (Test-Path -LiteralPath (Join-Path $root $relative) -PathType Leaf)) {
            throw "Not an a2swe framework workspace: missing $relative"
        }
    }
    $package = Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
    if ($package.name -ne 'a2swe') { throw 'Workspace package.json must identify the a2swe framework.' }
    $record = [ordered]@{ schemaVersion = '1.0.0'; workspace = $root }
    if ($NodePath) {
        $node = (Resolve-Path -LiteralPath $NodePath -ErrorAction Stop).ProviderPath
        if (-not (Test-Path -LiteralPath $node -PathType Leaf)) { throw 'NodePath must identify an executable file.' }
        $version = (& $node --version).Trim()
        if ($LASTEXITCODE -ne 0 -or $version -notmatch '^v(\d+)\.\d+\.\d+$' -or [int]$Matches[1] -lt 26) {
            throw 'Workspace registration requires a stable Node runtime with built-in TypeScript support (26 or newer).'
        }
        $record['nodePath'] = $node
    }
    if (-not $RegistrationPath) {
        if (-not $env:LOCALAPPDATA) { throw 'LOCALAPPDATA is unavailable; provide RegistrationPath explicitly.' }
        $RegistrationPath = Join-Path $env:LOCALAPPDATA 'a2swe\workspace.json'
    }
    $target = [IO.Path]::GetFullPath($RegistrationPath)
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
    $temporary = "$target.$([guid]::NewGuid().ToString('N')).tmp"
    try {
        [IO.File]::WriteAllText($temporary, ($record | ConvertTo-Json -Depth 4) + "`n", [Text.UTF8Encoding]::new($false))
        Move-Item -LiteralPath $temporary -Destination $target -Force
    } finally {
        if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
    }
    [pscustomobject]@{ workspace = $root; registrationPath = $target; nodePath = $record['nodePath'] }
}

function Resolve-ToolboxSteps([string[]]$Requested) {
    $allowed = 'All', 'Node', 'Deps', 'HostUpgrade', 'FrameworkUpgrade', 'AgentSync', 'RenderDeps',
        'Clean', 'Uprev', 'Gate', 'Build', 'NativeBuild', 'Package', 'NuGet', 'Install', 'Launch', 'Verify', 'Workspace'
    $expanded = @($Requested | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() })
    foreach ($item in $expanded) {
        if ($item -notin $allowed) { throw "Unknown toolbox step '$item'. Allowed: $($allowed -join ', ')" }
    }
    if (($expanded -contains 'All' -or $expanded -contains 'Node') -and $expanded.Count -ne 1) {
        throw 'All and Node are complete step groups; do not combine them with individual steps.'
    }
    return $expanded
}

# ---------------------------------------------------------------- constants
function Initialize-RepositoryPaths {
    $script:ProductName   = 'a2swe'
    $script:WindowTitle   = 'a2swe native console'
    $script:DesktopDir    = Join-Path $RepoRoot 'apps\desktop'
    $script:TauriDir      = Join-Path $script:DesktopDir 'src-tauri'
    $script:TargetDir     = Join-Path $RepoRoot 'target\cef'
    $script:ReleaseDir    = Join-Path $script:TargetDir 'release'
    $script:BundleDir     = Join-Path $script:ReleaseDir 'bundle'
    $script:MsixDir       = Join-Path $script:BundleDir 'msix'
    $script:MsixName      = 'a2swe.desktop'
    $script:MsixPublisher = 'CN=a2swe, O=a2swe, OID.2.25.311729368913984317654407730594956997722=1'
}
$script:RunStartedAt  = Get-Date
$script:LogPath       = $null
$script:CacheRoot     = $null
$script:DisposableBuildStaging = $false
$script:Artifacts     = [ordered]@{}
$script:LaunchedPid   = $null
$script:GateToolsReady = $false
$script:PluginPayloadDirectory = $null
$script:PluginPayloadConfig = $null
$script:PluginPayloadManifest = $null

class ToolboxError : System.Exception {
    [int]$Code
    ToolboxError([string]$message, [int]$code) : base($message) { $this.Code = $code }
}
function Fail([string]$Message, [int]$Code = 1) { throw [ToolboxError]::new($Message, $Code) }

# ---------------------------------------------------------------- logging
function Initialize-Logging {
    New-Item -ItemType Directory -Force -Path $LogRoot | Out-Null
    $stamp = (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + "-$PID"
    $script:LogPath = Join-Path $LogRoot "toolbox-$stamp.log"
    $script:TranscriptPath = Join-Path $LogRoot "toolbox-$stamp.transcript.log"
    "timestamp`tlevel`tmessage" | Set-Content -Path $script:LogPath -Encoding UTF8
    try { Start-Transcript -Path $script:TranscriptPath -Force | Out-Null } catch { Write-Log 'WARN' "Transcript not started: $($_.Exception.Message)" }
}
function Stop-Logging { try { Stop-Transcript | Out-Null } catch { } }
function Write-Log {
    param([ValidateSet('INFO', 'WARN', 'ERROR', 'CMD', 'OK', 'STEP')][string]$Level, [string]$Message)
    $line = "{0}`t{1}`t{2}" -f (Get-Date).ToString('o'), $Level, ($Message -replace "`r?`n", ' ')
    if ($script:LogPath) { Add-Content -Path $script:LogPath -Value $line -Encoding UTF8 }
    $color = switch ($Level) { 'ERROR' { 'Red' } 'WARN' { 'Yellow' } 'OK' { 'Green' } 'STEP' { 'Cyan' } 'CMD' { 'DarkGray' } default { 'Gray' } }
    Write-Host "[$Level] $Message" -ForegroundColor $color
}
function Format-CommandLine([string]$FilePath, [string[]]$Arguments) {
    (@($FilePath) + @($Arguments) | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }) -join ' '
}
function Invoke-Logged {
    param([string]$FilePath, [string[]]$Arguments = @(), [string]$WorkingDirectory = $RepoRoot, [int]$FailCode = 1, [switch]$AllowFailure)
    $display = Format-CommandLine $FilePath $Arguments
    Write-Log 'CMD' "$display (cwd: $WorkingDirectory)"
    Push-Location $WorkingDirectory
    try {
        $global:LASTEXITCODE = 0
        & $FilePath @Arguments 2>&1 | ForEach-Object { Write-Log 'CMD' ([string]$_) }
        $code = if ($null -ne $LASTEXITCODE) { [int]$LASTEXITCODE } else { 0 }
    } finally { Pop-Location }
    if ($code -ne 0 -and -not $AllowFailure) { Fail "Command failed with exit code ${code}: $display" $FailCode }
    if ($code -eq 0) { Write-Log 'OK' "Completed: $display" }
    return $code
}

# ---------------------------------------------------------------- helpers
function Update-SessionPath {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $managed = foreach ($name in 'A2SWE_PWSH', 'A2SWE_UV', 'A2SWE_DOTNET', 'A2SWE_NPM', 'A2SWE_NODE') {
        $exe = [Environment]::GetEnvironmentVariable($name, 'User')
        if ($exe -and (Test-Path -LiteralPath $exe -PathType Leaf)) { Split-Path -Parent $exe }
    }
    $paths = @($script:PathPrefix) + @($managed) + ($script:OriginalPath -split ';') + ($machine -split ';') + ($user -split ';')
    $env:Path = ($paths | Where-Object { $_ } | Select-Object -Unique) -join ';'
}
$script:OriginalPath = $env:Path
$script:PathPrefix = @()
function Add-PathPrefix([string]$Dir) {
    if ($Dir -and (Test-Path $Dir) -and ($script:PathPrefix -notcontains $Dir)) { $script:PathPrefix = @($Dir) + $script:PathPrefix }
    Update-SessionPath
}
function Get-Tool([string[]]$Names) {
    foreach ($n in $Names) { $c = Get-Command $n -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { return $c.Source } }
    return $null
}
function Get-Npm { $n = Get-Tool @('npm.cmd'); if (-not $n) { Fail 'npm.cmd not found on PATH.' 2 }; return $n }
function Get-HostArchitecture {
    $architecture = [Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToLowerInvariant()
    if ($architecture -notin 'x64', 'arm64') { Fail "Unsupported Windows architecture: $architecture" 2 }
    return $architecture
}
function Get-LatestGitHubRelease([string]$Repository) {
    $latest = Invoke-RestMethod "https://api.github.com/repos/$Repository/releases/latest" -TimeoutSec 90
    if ($latest.draft -or $latest.prerelease -or $latest.tag_name -notmatch '^v?\d+\.\d+\.\d+$') {
        Fail "No stable release returned for $Repository." 2
    }
    return $latest
}
function Save-ToolReceipt([string]$Name, [string]$Version, [string]$Executable, [string]$Source) {
    $directory = Join-Path $env:LOCALAPPDATA 'a2swe\toolbox\receipts'
    [IO.Directory]::CreateDirectory($directory) | Out-Null
    $record = [ordered]@{ name = $Name; version = $Version; executable = $Executable; source = $Source
        architecture = Get-HostArchitecture; sha256 = Get-Sha256 $Executable; verifiedAt = [DateTimeOffset]::UtcNow.ToString('o') }
    $target = Join-Path $directory "$Name.json"
    $temporary = "$target.$([guid]::NewGuid().ToString('N')).tmp"
    try {
        [IO.File]::WriteAllText($temporary, ($record | ConvertTo-Json) + "`n", [Text.UTF8Encoding]::new($false))
        Move-Item -LiteralPath $temporary -Destination $target -Force
    } finally { if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force } }
    Write-Log 'OK' "$Name $Version -> $Executable"
}
function Install-ReleaseArchive([string]$Name, [string]$Version, [string]$Url,
        [string]$Hash, [ValidateSet('SHA256', 'SHA512')][string]$Algorithm, [string]$Executable) {
    if (([uri]$Url).Scheme -ne 'https' -or $Hash -notmatch '^[a-fA-F0-9]+$' -or
        $Hash.Length -ne $(if ($Algorithm -eq 'SHA512') { 128 } else { 64 })) { Fail "Invalid verified download metadata for $Name." 2 }
    $architecture = Get-HostArchitecture
    $target = Join-Path $env:LOCALAPPDATA "a2swe\toolbox\tools\$Name-$Version-$architecture"
    $binary = Join-Path $target $Executable
    if (-not (Test-Path -LiteralPath $binary -PathType Leaf)) {
        $archive = Join-Path $script:CacheRoot "$Name-$Version-$architecture.zip"
        Invoke-WebRequest $Url -OutFile $archive -TimeoutSec 600
        if ((Get-FileHash -LiteralPath $archive -Algorithm $Algorithm).Hash -ine $Hash) { Fail "$Name archive checksum mismatch." 2 }
        $stage = Join-Path $script:CacheRoot "$Name-$([guid]::NewGuid().ToString('N'))"
        Expand-Archive -LiteralPath $archive -DestinationPath $stage
        if (-not (Test-Path -LiteralPath (Join-Path $stage $Executable) -PathType Leaf)) { Fail "$Name archive is missing $Executable." 2 }
        [IO.Directory]::CreateDirectory((Split-Path -Parent $target)) | Out-Null
        if (Test-Path -LiteralPath $target) { Fail "Incomplete $Name installation retained for inspection: $target" 2 }
        Move-Item -LiteralPath $stage -Destination $target
    }
    Add-PathPrefix (Split-Path -Parent $binary)
    return $binary
}
function Install-HostRuntime([ValidateSet('powershell', 'uv')][string]$Name) {
    $architecture = Get-HostArchitecture
    $repository = if ($Name -eq 'powershell') { 'PowerShell/PowerShell' } else { 'astral-sh/uv' }
    $release = Get-LatestGitHubRelease $repository
    $latest = $release.tag_name -replace '^v', ''
    $assetName = if ($Name -eq 'powershell') { "PowerShell-$latest-win-$architecture.zip" }
        else { 'uv-' + $(if ($architecture -eq 'arm64') { 'aarch64' } else { 'x86_64' }) + '-pc-windows-msvc.zip' }
    $asset = @($release.assets | Where-Object name -eq $assetName)
    if ($asset.Count -ne 1 -or $asset[0].digest -notmatch '^sha256:([a-fA-F0-9]{64})$') { Fail "Verified $assetName asset unavailable." 2 }
    $binaryName = if ($Name -eq 'powershell') { 'pwsh.exe' } else { 'uv.exe' }
    $binary = Install-ReleaseArchive $Name $latest $asset[0].browser_download_url $Matches[1] 'SHA256' $binaryName
    $actual = if ($Name -eq 'powershell') { (& $binary -NoLogo -NoProfile -Command '$PSVersionTable.PSVersion.ToString()') }
        else { ((& $binary --version) -split ' ')[1] }
    if ($LASTEXITCODE -ne 0 -or $actual.Trim() -ne $latest) { Fail "$Name failed latest-version verification: $actual (expected $latest)." 2 }
    $variable = if ($Name -eq 'powershell') { 'A2SWE_PWSH' } else { 'A2SWE_UV' }
    [Environment]::SetEnvironmentVariable($variable, $binary, 'User')
    [Environment]::SetEnvironmentVariable($variable, $binary, 'Process')
    Save-ToolReceipt $Name $latest $binary $asset[0].browser_download_url
}
function Get-LatestDotnetSdk {
    $index = Invoke-RestMethod 'https://dotnetcli.blob.core.windows.net/dotnet/release-metadata/releases-index.json' -TimeoutSec 90
    $latest = $index.'releases-index' | Where-Object { $_.'latest-sdk' -match '^\d+\.\d+\.\d+$' -and
        $_.'support-phase' -in 'active', 'maintenance' } | Sort-Object { [version]$_.'channel-version' } -Descending | Select-Object -First 1
    if (-not $latest) { Fail 'No supported stable .NET SDK found in official release metadata.' 2 }
    return $latest
}
function Install-Dotnet {
    $channel = Get-LatestDotnetSdk
    $latest = $channel.'latest-sdk'
    $metadata = Invoke-RestMethod $channel.'releases.json' -TimeoutSec 90
    $sdk = @($metadata.releases | ForEach-Object { $_.sdks } | Where-Object version -eq $latest | Select-Object -First 1)
    if ($sdk.Count -ne 1) { Fail "No release metadata for .NET SDK $latest." 2 }
    $rid = 'win-' + (Get-HostArchitecture)
    $asset = @($sdk[0].files | Where-Object { $_.rid -eq $rid -and $_.name -like '*.zip' })
    if ($asset.Count -ne 1) { Fail "No .NET SDK $latest archive for $rid." 2 }
    $binary = Install-ReleaseArchive 'dotnet' $latest $asset[0].url $asset[0].hash 'SHA512' 'dotnet.exe'
    $env:DOTNET_ROOT = Split-Path -Parent $binary
    $actual = (& $binary --version).Trim()
    if ($LASTEXITCODE -ne 0 -or $actual -ne $latest) { Fail ".NET SDK verification failed: $actual (expected $latest). Check global.json constraints." 2 }
    [Environment]::SetEnvironmentVariable('A2SWE_DOTNET', $binary, 'User')
    Save-ToolReceipt 'dotnet' $latest $binary $asset[0].url
    return $latest
}
function Invoke-HostUpgrade {
    Write-Log 'STEP' '== Latest stable user-local host tools =='
    Install-HostRuntime 'powershell'
    Install-HostRuntime 'uv'
    Install-Dotnet | Out-Null
    Install-Node
    Install-Npm
}
function Install-Npm {
    $npm = Get-Npm
    $latest = (& $npm view npm dist-tags.latest --json | ConvertFrom-Json)
    if ($LASTEXITCODE -ne 0 -or $latest -notmatch '^\d+\.\d+\.\d+$') { Fail 'Cannot resolve latest stable npm.' 2 }
    $directory = Join-Path $env:LOCALAPPDATA "a2swe\toolbox\tools\npm-$latest"
    $binary = Join-Path $directory 'npm.cmd'
    if (-not (Test-Path -LiteralPath $binary)) {
        Invoke-Logged $npm @('install', '--global', '--prefix', $directory, "npm@$latest", '--no-audit', '--no-fund') -FailCode 2 | Out-Null
    }
    if ((& $binary --version).Trim() -ne $latest -or $LASTEXITCODE -ne 0) { Fail 'npm version verification failed.' 2 }
    Add-PathPrefix $directory
    [Environment]::SetEnvironmentVariable('A2SWE_NPM', $binary, 'User')
    Save-ToolReceipt 'npm' $latest $binary 'https://registry.npmjs.org/npm/latest'
}
function Get-LatestNpmVersion([string]$Name, [string]$Channel = 'latest') {
    $raw = & (Get-Npm) view $Name dist-tags versions --json --prefer-online
    if ($LASTEXITCODE -ne 0) { Fail "Cannot resolve $Name from the npm registry." 2 }
    $metadata = $raw | ConvertFrom-Json
    $latest = $metadata.'dist-tags'.$Channel
    if ($Channel -eq 'latest' -and $latest -notmatch '^\d+\.\d+\.\d+$') {
        $latest = $metadata.versions | Where-Object { $_ -match '^\d+\.\d+\.\d+$' } |
            Sort-Object { [version]$_ } -Descending | Select-Object -First 1
        Write-Log 'WARN' "$Name tags latest as a prerelease; selected highest stable version $latest."
    }
    if (-not $latest) { Fail "No $Channel release found for $Name." 2 }
    return [string]$latest
}
function Invoke-FrameworkUpgrade {
    Write-Log 'STEP' '== Latest framework dependencies =='
    $latest = Install-Dotnet
    $framework = 'net' + ([version]$latest).Major + '.0'
    foreach ($name in 'A2swe.Protocol', 'A2swe.Runtime', 'A2swe.Pipeline', 'A2swe.Codecs',
        'A2swe.Plugin.Copilot', 'A2swe.Plugin.Desktop', 'A2swe.Plugin.GenAudio',
        'A2swe.Plugin.WinForms', 'A2swe.Plugin.WinGpu', 'A2swe.Plugin.Yumlog', 'A2swe.Plugin') {
        $file = Get-ChildItem -LiteralPath (Join-Path $RepoRoot "apps\native\$name") -File -Filter "$name.*proj" -ErrorAction Stop |
            Select-Object -First 1 -ExpandProperty FullName
        if (-not $file) { Fail "Native project file is missing for $name." 4 }
        $source = [IO.File]::ReadAllText($file)
        $pattern = '<TargetFramework>net\d+\.0(?<platform>-windows)?</TargetFramework>'
        if ([regex]::Matches($source, $pattern).Count -ne 1) { Fail "Unsupported target-framework declaration: $file" 2 }
        $updated = [regex]::Replace($source, $pattern, "<TargetFramework>$framework`${platform}</TargetFramework>")
        if ($updated -cne $source) { [IO.File]::WriteAllText($file, $updated, [Text.UTF8Encoding]::new($false)) }
        Invoke-Logged 'dotnet' @('build', $file, '-c', 'Release', '--nologo') -FailCode 4 | Out-Null
    }
    Install-Node
    Install-Npm
    $npm = Get-Npm
    $groups = @(
        @{ Directory = '.'; Packages = @('@napi-rs/canvas') },
        @{ Directory = 'docs'; Packages = @('mermaid', '@mermaid-js/layout-elk') },
        @{ Directory = 'template'; Packages = @('mermaid', '@marp-team/marp-core') },
        @{ Directory = 'apps\desktop'; Packages = @('@tauri-apps/api', '@tauri-apps/cli') }
    )
    foreach ($group in $groups) {
        $arguments = foreach ($name in $group.Packages) {
            $channel = if ($name -eq '@marp-team/marp-core') { $MarpChannel } else { 'latest' }
            $latest = Get-LatestNpmVersion $name $channel
            Write-Log 'INFO' "Resolved $name channel=$channel version=$latest"
            "$name@$latest"
        }
        Invoke-Logged $npm (@('install', '--save-exact=false', '--no-audit', '--no-fund') + $arguments) -WorkingDirectory (Join-Path $RepoRoot $group.Directory) -FailCode 4 | Out-Null
    }
    foreach ($name in 'tauri', 'tauri-build') {
        $metadata = Invoke-RestMethod "https://crates.io/api/v1/crates/$name" -Headers @{ 'User-Agent' = 'a2swe-toolbox' } -TimeoutSec 90
        $latest = $metadata.crate.max_stable_version
        if ($latest -notmatch '^\d+\.\d+\.\d+$') { Fail "No stable $name release returned." 2 }
        $arguments = @('add', "$name@$latest", '--manifest-path', (Join-Path $script:TauriDir 'Cargo.toml'))
        if ($name -eq 'tauri-build') { $arguments += '--build' }
        Invoke-Logged 'cargo' $arguments -FailCode 4 | Out-Null
    }
    Ensure-CargoTauri
    Invoke-Logged 'cargo' @('update', '--manifest-path', (Join-Path $script:TauriDir 'Cargo.toml'), '-p', 'tauri', '-p', 'tauri-build') -FailCode 4 | Out-Null
    Invoke-Logged $npm @('run', 'typecheck') -FailCode 4 | Out-Null
    Invoke-Logged $npm @('--prefix', 'template', 'run', 'typecheck') -FailCode 4 | Out-Null
    Invoke-Logged $npm @('--prefix', 'apps\desktop', 'run', 'build') -FailCode 4 | Out-Null
    Invoke-Logged $npm @('--prefix', 'docs', 'run', 'build') -FailCode 4 | Out-Null
}
function Sync-CopilotAgents {
    Write-Log 'STEP' "== Agent sync: $AgentsRepoUrl =="
    $git = Get-Tool @('git.exe')
    if (-not $git) { Fail 'Git is required for agent synchronization.' 2 }
    $remoteHead = & $git ls-remote --symref $AgentsRepoUrl HEAD 2>&1
    if ($LASTEXITCODE -ne 0) { Fail "Cannot access $AgentsRepoUrl; existing agents remain untouched. Verify repository access. $($remoteHead -join ' ')" 2 }
    $branch = ($remoteHead | Select-String '^ref: refs/heads/(.+)\s+HEAD$').Matches.Groups[1].Value
    if (-not $branch) { Fail 'Agent repository does not advertise a default branch.' 2 }
    if (-not (Test-Path -LiteralPath $AgentsPath)) {
        Invoke-Logged $git @('clone', '--branch', $branch, $AgentsRepoUrl, $AgentsPath) -FailCode 2 | Out-Null
    } else {
        $root = & $git -C $AgentsPath rev-parse --show-toplevel 2>$null
        if ($LASTEXITCODE -ne 0 -or [IO.Path]::GetFullPath($root) -ine [IO.Path]::GetFullPath($AgentsPath)) { Fail "AgentsPath is not a dedicated Git checkout: $AgentsPath" 2 }
        $dirty = & $git -C $AgentsPath status --porcelain
        if ($LASTEXITCODE -ne 0 -or $dirty) { Fail 'Agent checkout contains local changes; commit or move them before syncing. No files were replaced.' 2 }
        $current = (& $git -C $AgentsPath branch --show-current).Trim()
        if ($current -ne $branch) { Fail "Agent checkout is on '$current', expected default branch '$branch'; no branch was switched." 2 }
        Invoke-Logged $git @('-C', $AgentsPath, 'fetch', $AgentsRepoUrl, $branch) -FailCode 2 | Out-Null
        & $git -C $AgentsPath merge-base --is-ancestor HEAD FETCH_HEAD
        if ($LASTEXITCODE -ne 0) { Fail 'Agent histories diverge; retained both histories without reset or merge. Reconcile before retrying.' 2 }
        $origin = (& $git -C $AgentsPath remote get-url origin).Trim()
        if ($LASTEXITCODE -ne 0) { Fail 'Agent checkout has no origin remote.' 2 }
        if ($origin -ne $AgentsRepoUrl) {
            $backup = 'previous-origin-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmss')
            Invoke-Logged $git @('-C', $AgentsPath, 'remote', 'add', $backup, $origin) -FailCode 2 | Out-Null
            Invoke-Logged $git @('-C', $AgentsPath, 'remote', 'set-url', 'origin', $AgentsRepoUrl) -FailCode 2 | Out-Null
        }
        Invoke-Logged $git @('-C', $AgentsPath, 'fetch', 'origin', $branch) -FailCode 2 | Out-Null
        Invoke-Logged $git @('-C', $AgentsPath, 'merge', '--ff-only', "origin/$branch") -FailCode 2 | Out-Null
        Invoke-Logged $git @('-C', $AgentsPath, 'branch', '--set-upstream-to', "origin/$branch", $branch) -FailCode 2 | Out-Null
    }
    Write-Log 'OK' "Agents synchronized without discarding local history: $AgentsPath"
}
# The one supported source of the MSVC linker and Windows SDK libraries that the
# Tauri host and Rust need. Machine scope, so it needs an elevated (UAC) prompt.
$script:MsvcBuildToolsInstallCommand = 'winget install --id Microsoft.VisualStudio.2022.BuildTools --exact --source winget --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"'
# ERROR_INSTALL_USEREXIT (1602) and ERROR_CANCELLED (1223): a declined, timed-out or
# unattended UAC prompt.
$script:InstallerCancelledCodes = @(1602, 1223)
function Test-ToolboxElevated {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    return ([Security.Principal.WindowsPrincipal]$identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}
function Invoke-Winget {
    param([string]$Id, [string]$WingetVersion, [string[]]$Extra = @(), [switch]$Machine)
    $winget = Get-Tool @('winget.exe')
    if (-not $winget) { Fail "winget not available; install $Id manually." 2 }
    $scope = if ($Machine) { 'machine' } else { 'user' }
    $manual = "winget install --id $Id --exact --source winget --scope $scope"
    if ($Id -eq 'Microsoft.VisualStudio.2022.BuildTools') { $manual = $script:MsvcBuildToolsInstallCommand }
    if ($Machine -and -not (Test-ToolboxElevated)) {
        # An unelevated machine-scope install raises a UAC prompt that an unattended
        # run cannot answer; it ends in 1602 minutes later. Stop now with the command.
        Fail "$Id needs a machine-scope (UAC) install and this session is not elevated. From an elevated prompt run: $manual" 2
    }
    $wargs = @('install', '--id', $Id, '--exact', '--source', 'winget', '--scope', $scope,
        '--silent', '--disable-interactivity', '--accept-package-agreements', '--accept-source-agreements') + $Extra
    if ($WingetVersion) { $wargs += @('--version', $WingetVersion) }
    $code = Invoke-Logged -FilePath $winget -Arguments $wargs -AllowFailure
    if ($script:InstallerCancelledCodes -contains $code) {
        Fail "$Id was not installed: the installer was cancelled (exit $code), usually a declined or unattended UAC prompt. From an elevated prompt run: $manual" 2
    }
    if ($code -ne 0 -and $code -ne -1978335189) { Fail "WinGet failed to install $Id (exit $code). Manual install: $manual" 2 }
    Update-SessionPath
}
function Initialize-Repository {
    $candidate = $null
    if ($RepoRoot) {
        $candidate = $RepoRoot
    } elseif ($CheckoutPath) {
        $candidate = $CheckoutPath
    } else {
        $adjacent = Join-Path $PSScriptRoot '..'
        $adjacentManifest = Join-Path $adjacent 'package.json'
        if ((Test-Path -LiteralPath $adjacentManifest -PathType Leaf) -and
            (Read-Json $adjacentManifest).name -eq 'a2swe') {
            $candidate = $adjacent
        }
    }
    if (-not $candidate) {
        Fail 'No a2swe checkout was detected. Pass -RepoRoot (for example, -RepoRoot G:\a2swe) to the GitHub-hosted toolbox script.' 2
    }
    if (-not [IO.Path]::IsPathRooted($candidate)) {
        $candidate = Join-Path (Get-Location) $candidate
    }
    $script:RepoRoot = [IO.Path]::GetFullPath($candidate)
    $RepoRoot = $script:RepoRoot
    $manifest = Join-Path $RepoRoot 'package.json'
    if ((Test-Path -LiteralPath $manifest -PathType Leaf) -and (Read-Json $manifest).name -eq 'a2swe') {
        if (Test-Path -LiteralPath (Join-Path $RepoRoot '.git')) {
            Write-Log 'OK' "Using existing checkout: $RepoRoot"
        } else {
            Write-Log 'WARN' "Using extracted a2swe source tree without Git metadata: $RepoRoot"
        }
    } else {
        if ((Test-Path -LiteralPath $RepoRoot) -and @(Get-ChildItem -LiteralPath $RepoRoot -Force -ErrorAction SilentlyContinue).Count) {
            Fail "Refusing to overwrite non-empty checkout path: $RepoRoot" 2
        }
        $git = Get-Tool @('git.exe')
        if (-not $git) {
            Invoke-Winget -Id 'Git.Git'
            $git = Get-Tool @('git.exe')
        }
        if (-not $git) { Fail 'git was not found after WinGet installation.' 2 }
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $RepoRoot) | Out-Null
        Invoke-Logged $git @('clone', '--branch', $RepoRef, '--single-branch', $RepoUrl, $RepoRoot) -FailCode 2 -WorkingDirectory (Split-Path -Parent $RepoRoot) | Out-Null
        if (-not (Test-Path -LiteralPath $manifest -PathType Leaf) -or (Read-Json $manifest).name -ne 'a2swe') {
            Fail "Cloned repository is not a2swe: $RepoRoot" 2
        }
        Write-Log 'OK' "Cloned $RepoUrl at $RepoRef to $RepoRoot"
    }
    Initialize-RepositoryPaths
}
function Read-Json([string]$Path) { Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json }
function Get-RepoVersion { (Read-Json (Join-Path $RepoRoot 'package.json')).version }
function Get-Sha256([string]$Path) { (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash }
function Get-NsisPayloadHash([string]$Path) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    $marker = 'BUNDLE_TYPE_VAR_NSS'
    $payload = [Text.Encoding]::Latin1.GetString($bytes)
    $offset = $payload.IndexOf($marker, [StringComparison]::Ordinal)
    # Tauri changes the three-byte bundle tag in the copy shipped by NSIS.
    if ($offset -ge 0 -and $offset -eq $payload.LastIndexOf($marker, [StringComparison]::Ordinal)) {
        [Array]::Copy([Text.Encoding]::ASCII.GetBytes('BUNDLE_TYPE_VAR_UNK'), 0, $bytes, $offset, $marker.Length)
    }
    return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes))
}
function Add-Artifact([string]$Label, [string]$Path) {
    $item = Get-Item -LiteralPath $Path
    $hash = Get-Sha256 $Path
    $script:Artifacts[$Label] = [pscustomobject]@{ Path = $item.FullName; Bytes = $item.Length; SHA256 = $hash }
    Write-Log 'OK' "Artifact ${Label}: $($item.FullName) bytes=$($item.Length) sha256=$hash"
}
function Initialize-PackageNetwork {
    $python = Get-Tool @('python.exe')
    if ($python) {
        $indexLine = & $python -m pip config list 2>$null | Where-Object { $_ -match '^global\.index-url=' } | Select-Object -Last 1
        $index = if ($indexLine -match "^global\.index-url=(?:'([^']+)'|`"([^`"]+)`"|(\S+))$") {
            @($Matches[1], $Matches[2], $Matches[3] | Where-Object { $_ })[0]
        } else { $null }
        if ($LASTEXITCODE -eq 0 -and $index) {
            $env:PIP_INDEX_URL = $index
            $env:UV_DEFAULT_INDEX = $index
            $env:UV_INDEX_URL = $index
            Write-Log 'INFO' "Python package index: $index"
        }
    }
    $env:UV_SYSTEM_CERTS = 'true'
    $env:UV_HTTP_TIMEOUT = '300'
    $env:UV_RETRIES = '8'
}

# ---------------------------------------------------------------- Deps
# $Ver is a minimum: '3.14' accepts 3.14.x and any newer 3.x. Newest install wins.
function Find-PythonExe([string]$Ver) {
    $parts = $Ver.Split('.')
    $min = [version]("$($parts[0]).$($parts[1])" + $(if ($parts.Count -gt 2) { ".$($parts[2])" } else { '' }))
    $candidates = foreach ($minor in ([int]$parts[1] + 6)..([int]$parts[1])) {
        $mm = "$($parts[0])$minor"
        (Join-Path $env:LOCALAPPDATA "Programs\Python\Python$mm\python.exe")
        (Join-Path $env:ProgramFiles "Python$mm\python.exe")
        "C:\Python$mm\python.exe"
    }
    $uv = Get-Tool @('uv.exe')
    if ($uv) {
        $found = (& $uv python find --no-project ">=$Ver" 2>$null | Select-Object -Last 1)
        if ($LASTEXITCODE -eq 0 -and $found) { $candidates = @($candidates) + $found.Trim() }
    }
    foreach ($c in $candidates) {
        if (Test-Path -LiteralPath $c) {
            $v = (& $c -c "import platform;print(platform.python_version())" 2>$null)
            if ($v -match '^(\d+\.\d+\.\d+)' -and [version]$Matches[1] -ge $min) { return $c }
            Write-Log 'INFO' "Found $c but version is '$v' (want >= $Ver)."
        }
    }
    return $null
}
function Install-Python {
    if ($PythonVersion -eq 'latest') {
        $uv = Get-Tool @('uv.exe')
        if (-not $uv) { Install-HostRuntime 'uv'; $uv = Get-Tool @('uv.exe') }
        $available = & $uv python list --only-downloads --output-format json
        if ($LASTEXITCODE -ne 0) { Fail 'uv could not resolve downloadable Python versions.' 2 }
        $latest = ($available | ConvertFrom-Json | Where-Object { $_.implementation -eq 'cpython' -and
            $_.variant -eq 'default' -and $_.version -match '^\d+\.\d+\.\d+$' } |
            Sort-Object { [version]$_.version } -Descending | Select-Object -First 1).version
        if (-not $latest) { Fail 'uv returned no stable CPython download for this architecture.' 2 }
        $script:PythonVersion = $latest
    }
    Write-Log 'STEP' "Python $PythonVersion"
    $exe = Find-PythonExe $PythonVersion
    if (-not $exe) {
        Initialize-PackageNetwork
        $uv = Get-Tool @('uv.exe')
        if (-not $uv) {
            Invoke-Winget -Id 'Astral-sh.uv'
            $uv = Get-Tool @('uv.exe')
        }
        if (-not $uv) { Fail 'uv was not found after installation.' 2 }
        Invoke-Logged $uv @('python', 'install', $PythonVersion) -FailCode 2 | Out-Null
        $exe = (& $uv python find --no-project $PythonVersion 2>$null | Select-Object -Last 1).Trim()
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $exe)) { $exe = $null }
        if (-not $exe) { Fail "Python $PythonVersion still not found after the uv install." 2 }
    }
    $dir = Split-Path $exe -Parent
    # Tests and project scripts call `python3`; python.org builds only ship python.exe,
    # and the WindowsApps Store stub would otherwise answer `python3`. A python3.exe
    # already next to python.exe is used as is. Otherwise the alias lives in the
    # user-writable toolbox bin folder, so an all-users Python needs no elevation.
    # It is a hardlink when the OS allows one and a copy otherwise; either way it
    # loads python3XY.dll from $dir on PATH and finds the stdlib from that DLL.
    $aliasDir = $null
    if (-not (Test-Path -LiteralPath (Join-Path $dir 'python3.exe') -PathType Leaf)) {
        $aliasDir = Join-Path $env:LOCALAPPDATA 'a2swe\toolbox\bin'
        $py3 = Join-Path $aliasDir 'python3.exe'
        New-Item -ItemType Directory -Force -Path $aliasDir | Out-Null
        $current = (Test-Path -LiteralPath $py3 -PathType Leaf) -and
            ((Get-FileHash -LiteralPath $py3).Hash -eq (Get-FileHash -LiteralPath $exe).Hash)
        if (-not $current) {
            Remove-Item -LiteralPath $py3 -Force -ErrorAction SilentlyContinue
            try { New-Item -ItemType HardLink -Path $py3 -Target $exe -ErrorAction Stop | Out-Null; $how = 'hardlink' }
            catch { Copy-Item -LiteralPath $exe -Destination $py3 -Force; $how = 'copy' }
            Write-Log 'OK' "python3 alias ($how of $exe): $py3"
        }
    }
    Add-PathPrefix (Join-Path $dir 'Scripts'); Add-PathPrefix $dir; Add-PathPrefix $aliasDir
    $v3 = & python3 -c "import platform;print(platform.python_version())" 2>$null
    $installedVersion = & $exe -c "import platform;print(platform.python_version())"
    if ($v3 -ne $installedVersion) { Fail "python3 on PATH reports '$v3', expected installed Python $installedVersion." 2 }
    Write-Log 'OK' "python3 -> $((Get-Command python3).Source) ($v3)"
}
function Install-Ffmpeg {
    Write-Log 'STEP' 'FFmpeg'
    if (-not (Get-Tool @('ffmpeg.exe')) -or -not (Get-Tool @('ffprobe.exe'))) {
        Invoke-Winget -Id 'Gyan.FFmpeg'
        Add-PathPrefix (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links')
    }
    $ff = Get-Tool @('ffmpeg.exe'); $fp = Get-Tool @('ffprobe.exe')
    if (-not $ff -or -not $fp) { Fail 'ffmpeg/ffprobe not on PATH after install.' 2 }
    Write-Log 'OK' "ffmpeg -> $ff ($((& $ff -hide_banner -version)[0]))"
}
# The bridge runs desktop.ts with Node 26 type stripping. Returns the first Node 26+
# among the toolbox copy and PATH, or $null. Older versions are never returned.
function Get-Node26 {
    $portable = [Environment]::GetEnvironmentVariable('A2SWE_NODE', 'User')
    foreach ($candidate in @($env:A2SWE_NODE, $portable, (Get-Tool @('node.exe', 'node')))) {
        if (-not $candidate -or -not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
        $v = ((& $candidate --version 2>$null) -replace '^v', '').Trim()
        if ($v -match '^(\d+)\.\d+\.\d+$' -and [int]$Matches[1] -ge 26) { return $candidate }
    }
    return $null
}
# A persisted A2SWE_NODE that is not Node 26+ (an old toolbox Node 24) would pin the
# desktop bridge to it. Repoint it, or clear it when no Node 26 exists.
function Sync-A2sweNodeEnv([string]$Node) {
    $saved = [Environment]::GetEnvironmentVariable('A2SWE_NODE', 'User')
    if ($Node) {
        if ($saved -ne $Node) { Write-Log 'INFO' "A2SWE_NODE: '$saved' -> '$Node'" }
        [Environment]::SetEnvironmentVariable('A2SWE_NODE', $Node, 'User'); $env:A2SWE_NODE = $Node
    } elseif ($saved) {
        Write-Log 'WARN' "A2SWE_NODE '$saved' is not Node 26; clearing it."
        [Environment]::SetEnvironmentVariable('A2SWE_NODE', $null, 'User'); Remove-Item Env:A2SWE_NODE -ErrorAction SilentlyContinue
    }
}
function Install-Node {
    if ($NodeVersion -eq 'latest') {
        $latest = Invoke-RestMethod 'https://nodejs.org/dist/index.json' -TimeoutSec 90 | ForEach-Object { $_ } |
            Where-Object { $_.version -match '^v\d+\.\d+\.\d+$' } |
            Sort-Object { [version]($_.version -replace '^v', '') } -Descending | Select-Object -First 1
        if (-not $latest) { Fail 'No stable Node.js release returned.' 2 }
        $script:NodeVersion = $latest.version -replace '^v', ''
    }
    if ([version]$NodeVersion -lt [version]'26.0.0') { Fail 'Node.js 26 or newer is required.' 2 }
    $architecture = Get-HostArchitecture
    Write-Log 'STEP' "Node.js $NodeVersion ($architecture)"
    $node = Get-Tool @('node.exe')
    $version = if ($node) { ((& $node --version) -replace '^v', '').Trim() }
    if ($version -eq $NodeVersion -and (& $node -p 'process.arch') -eq $architecture) {
        Write-Log 'OK' "node -> $node (v$version); npm $((& (Get-Npm) --version))"
        Sync-A2sweNodeEnv $node
        Save-ToolReceipt 'node' $NodeVersion $node 'https://nodejs.org/dist/index.json'
        return
    }

    $name = "node-v$NodeVersion-win-$architecture"
    $toolDir = Join-Path $env:LOCALAPPDATA 'a2swe\toolbox\tools'
    $installDir = Join-Path $toolDir $name
    if (-not (Test-Path -LiteralPath (Join-Path $installDir 'node.exe'))) {
        $archive = Join-Path $script:CacheRoot "$name.zip"
        $url = "https://nodejs.org/dist/v$NodeVersion"
        Write-Log 'INFO' "Downloading $url/$name.zip"
        $checksums = (Invoke-WebRequest -Uri "$url/SHASUMS256.txt" -TimeoutSec 60).Content
        $entry = [regex]::Match($checksums, "(?m)^([a-f0-9]{64}) +$([regex]::Escape("$name.zip"))\r?$")
        if (-not $entry.Success) { Fail "Node checksum missing for $name.zip." 2 }
        Invoke-WebRequest -Uri "$url/$name.zip" -OutFile $archive -TimeoutSec 180
        if ((Get-Sha256 $archive) -ne $entry.Groups[1].Value) { Fail 'Node archive checksum mismatch.' 2 }
        $stage = Join-Path $script:CacheRoot 'node'
        Expand-Archive -LiteralPath $archive -DestinationPath $stage
        New-Item -ItemType Directory -Path $toolDir -Force | Out-Null
        Move-Item -LiteralPath (Join-Path $stage $name) -Destination $installDir
    }
    Add-PathPrefix $installDir
    $node = Get-Tool @('node.exe')
    if ((& $node --version) -ne "v$NodeVersion") { Fail "Node v$NodeVersion failed verification." 2 }
    Write-Log 'OK' "node -> $node (v$NodeVersion); npm $((& (Get-Npm) --version))"
    Sync-A2sweNodeEnv $node
    Save-ToolReceipt 'node' $NodeVersion $node "https://nodejs.org/dist/v$NodeVersion/$name.zip"
}
function Initialize-Msvc {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    $installations = if (Test-Path -LiteralPath $vswhere) {
        (& $vswhere -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -format json | ConvertFrom-Json) |
            Sort-Object { [version]$_.installationVersion } -Descending | Select-Object -ExpandProperty installationPath
    }
    foreach ($installation in $installations) {
        $toolchain = Get-ChildItem -LiteralPath (Join-Path $installation 'VC\Tools\MSVC') -Directory -ErrorAction SilentlyContinue |
            Where-Object {
                (Test-Path -LiteralPath (Join-Path $_.FullName 'bin\Hostx64\x64\cl.exe') -PathType Leaf) -and
                (Test-Path -LiteralPath (Join-Path $_.FullName 'include\vcruntime.h') -PathType Leaf) -and
                (Test-Path -LiteralPath (Join-Path $_.FullName 'lib\x64\msvcrt.lib') -PathType Leaf) -and
                (Test-Path -LiteralPath (Join-Path $_.FullName 'lib\x64\libcmt.lib') -PathType Leaf)
            } |
            Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
        $devCmd = Join-Path $installation 'Common7\Tools\VsDevCmd.bat'
        if (-not $toolchain -or -not (Test-Path -LiteralPath $devCmd)) { continue }
        $arguments = '/d /s /c ""' + $devCmd + '" -no_logo -arch=amd64 -host_arch=amd64 -vcvars_ver=' + $toolchain.Name + ' && set"'
        $startInfo = [Diagnostics.ProcessStartInfo]::new($env:ComSpec, $arguments)
        $startInfo.RedirectStandardOutput = $true
        $startInfo.UseShellExecute = $false
        $startInfo.CreateNoWindow = $true
        $developerShell = [Diagnostics.Process]::Start($startInfo)
        try {
            $settings = $developerShell.StandardOutput.ReadToEnd() -split '\r?\n'
            $developerShell.WaitForExit()
            if ($developerShell.ExitCode -ne 0) { continue }
        } finally { $developerShell.Dispose() }
        foreach ($setting in $settings) {
            if ($setting -match '^(Path|INCLUDE|LIB|LIBPATH|WindowsSdkDir|WindowsSDKVersion|VCToolsInstallDir)=(.*)$') {
                [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
            }
        }
        $linker = Join-Path $toolchain.FullName 'bin\Hostx64\x64\link.exe'
        $sdkLibraries = @($env:LIB -split ';' | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'kernel32.lib')) })
        if ((Test-Path -LiteralPath $linker) -and $sdkLibraries.Count) {
            $env:CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER = $linker
            $env:CC = Join-Path $toolchain.FullName 'bin\Hostx64\x64\cl.exe'
            Write-Log 'OK' "MSVC desktop linker -> $linker; Windows SDK $env:WindowsSDKVersion"
            return $true
        }
    }
    return $false
}
function Test-Rust {
    Write-Log 'STEP' 'Rust toolchain'
    $cargoBin = Join-Path ($(if ($env:CARGO_HOME) { $env:CARGO_HOME } else { Join-Path $env:USERPROFILE '.cargo' })) 'bin'
    if (-not (Get-Tool @('cargo.exe'))) { Add-PathPrefix $cargoBin }
    if (-not (Get-Tool @('cargo.exe'))) {
        Invoke-Winget -Id 'Rustlang.Rustup'
        Add-PathPrefix $cargoBin
        $rustup = Get-Tool @('rustup.exe'); if ($rustup) { Invoke-Logged $rustup @('default', 'stable') -FailCode 2 | Out-Null }
    }
    $cargo = Get-Tool @('cargo.exe'); if (-not $cargo) { Fail 'cargo not found after rustup install.' 2 }
    Write-Log 'OK' "cargo -> $cargo ($((& $cargo --version)))"
    if (-not (Initialize-Msvc)) {
        Invoke-Winget -Id 'Microsoft.VisualStudio.2022.BuildTools' -Machine -Extra @('--override',
            '--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended')
        if (-not (Initialize-Msvc)) { Fail 'An x64 MSVC desktop toolchain with the Windows SDK could not be initialized.' 2 }
    }
}
function Get-SdkTool([string]$Name) {
    $root = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
    $hit = Get-ChildItem -Path $root -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^\d+\.\d+\.\d+\.\d+$' } |
        Sort-Object { [version]$_.Name } -Descending |
        ForEach-Object { Join-Path $_.FullName "x64\$Name" } | Where-Object { Test-Path $_ } | Select-Object -First 1
    return $hit
}
function Test-WindowsSdk {
    Write-Log 'STEP' 'Windows SDK packaging tools'
    foreach ($t in 'makeappx.exe', 'signtool.exe') {
        $p = Get-SdkTool $t
        if (-not $p) {
            Invoke-Winget -Id 'Microsoft.WindowsSDK.10.0.26100' -Machine
            $p = Get-SdkTool $t
            if (-not $p) { Fail "$t was not found after installing the Windows SDK." 2 }
        }
        Write-Log 'OK' "$t -> $p"
    }
}
function Install-RenderDependencies {
    $lockPath = [IO.Path]::GetFullPath($RepoRoot).ToUpperInvariant()
    $key = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($lockPath)))
    $lock = [Threading.Mutex]::new($false, "Local\a2swe-render-deps-$key")
    $owned = $false
    try {
        try { $owned = $lock.WaitOne(0) }
        catch [Threading.AbandonedMutexException] { $owned = $true }
        if (-not $owned) { Fail "Another run is installing the renderer in $RepoRoot." 2 }
        Install-LockedRenderer
    } finally {
        if ($owned) { $lock.ReleaseMutex() }
        $lock.Dispose()
    }
}
function Install-LockedRenderer {
    Write-Log 'STEP' 'Locked narration and video dependencies'
    if (-not (Get-Tool @('uv.exe'))) { Invoke-Winget -Id 'Astral-sh.uv' }
    $uv = Get-Tool @('uv.exe')
    if (-not $uv) { Fail 'uv was not found after install.' 2 }
    Initialize-PackageNetwork
    $template = Join-Path $RepoRoot 'template'
    $renderVersion = (Get-Content -LiteralPath (Join-Path $template '.python-version') -Raw).Trim()
    $prefix = Join-Path $RepoRoot '.a2swe\speech315'
    $renderPython = Join-Path $prefix 'python.exe'
    if (-not (Test-Path -LiteralPath $renderPython)) {
        $archive = Join-Path $script:CacheRoot 'micromamba-win-64.tar.bz2'
        $mambaSource = 'https://conda.anaconda.org/conda-forge/win-64/micromamba-2.10.0-0.tar.bz2'
        Invoke-WebRequest -Uri $mambaSource -OutFile $archive -TimeoutSec 120
        if ((Get-Sha256 $archive) -ne '6283f25f8142606d86e81a43c7103b5d4f1d5c2027e3f9d7326eff23b33930d8') {
            Fail 'Micromamba bootstrap checksum mismatch.' 2
        }
        $bootstrap = Join-Path $script:CacheRoot 'micromamba'
        New-Item -ItemType Directory -Path $bootstrap | Out-Null
        Invoke-Logged (Get-Tool @('tar.exe')) @('-xjf', $archive, '-C', $bootstrap) -FailCode 2 | Out-Null
        $mamba = Get-ChildItem -LiteralPath $bootstrap -Filter micromamba.exe -File -Recurse | Select-Object -First 1
        if (-not $mamba) { Fail 'Micromamba did not unpack.' 2 }
        $env:MAMBA_ROOT_PREFIX = Join-Path $env:LOCALAPPDATA 'a2swe\toolbox\mamba'
        Invoke-Logged $mamba.FullName @('create', '--yes', '-p', $prefix, '-c', 'conda-forge', '--strict-channel-priority',
            "python=$renderVersion", 'onnxruntime=*=*_cpu', 'numpy', 'scipy', 'pysoundfile', 'pip') -FailCode 2 | Out-Null
    }
    $actual = & $renderPython -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")'
    if ($actual -ne $renderVersion) { Fail "Renderer requires Python $renderVersion, got $actual." 2 }
    $git = Get-Tool @('git.exe')
    if (-not $git) { Fail 'git is required to retrieve the speech fork sources.' 2 }
    $wheelDir = Join-Path $prefix 'verified-wheels'
    New-Item -ItemType Directory -Path $wheelDir -Force | Out-Null
    $sources = (Read-Json (Join-Path $template 'speech-sources.json')).PSObject.Properties
    $receipt = [ordered]@{}
    $wheels = @()
    foreach ($entry in $sources) {
        $name = $entry.Name
        if ($entry.Value -notmatch '^https://github\.com/(DarbotLM/(?:kokoro|kokoro-onnx|misaki))/commit/([a-f0-9]{40})$') {
            Fail "Invalid speech source reference for $name." 2
        }
        $repository = $Matches[1]
        $commit = $Matches[2]
        $checkout = Join-Path $script:CacheRoot $name
        Invoke-Logged $git @('clone', '--no-checkout', '--depth=1', "https://github.com/$repository.git", $checkout) -FailCode 2 | Out-Null
        Invoke-Logged $git @('-C', $checkout, 'fetch', '--depth=1', 'origin', $commit) -FailCode 2 | Out-Null
        Invoke-Logged $git @('-C', $checkout, 'checkout', '--detach', $commit) -FailCode 2 | Out-Null
        if ((& $git -C $checkout rev-parse HEAD) -ne $commit) { Fail "Unexpected source commit for $name." 2 }
        $spec = Join-Path $checkout 'pyproject.toml'
        $pyTag = 'py' + ($renderVersion -replace '\.', '')
        $content = [IO.File]::ReadAllText($spec).Replace('Python :: 3.14', "Python :: $renderVersion").Replace('Python :: 3.15', "Python :: $renderVersion").Replace('py314.1', "$pyTag.1").Replace('py315.1', "$pyTag.1")
        $content = [regex]::Replace($content, '(?m)^requires-python = "[^"]+"', 'requires-python = ">=3.15"')
        [IO.File]::WriteAllText($spec, $content, [Text.UTF8Encoding]::new($false))
        $wheelStage = Join-Path $script:CacheRoot "$name-wheel"
        Invoke-Logged $uv @('build', '--wheel', '--python', $renderPython, '--out-dir', $wheelStage,
            '--no-sources', $checkout) -FailCode 2 | Out-Null
        $built = @(Get-ChildItem -LiteralPath $wheelStage -Filter '*.whl' -File)
        if ($built.Count -ne 1) { Fail "Expected one built wheel for $name." 2 }
        $wheel = Copy-Item -LiteralPath $built[0].FullName -Destination $wheelDir -Force -PassThru
        $wheels += $wheel.FullName
        $receipt[$name] = @{
            source = $entry.Value
            version = $wheel.Name.Split('-')[1]
            sha256 = (Get-Sha256 $wheel.FullName).ToLowerInvariant()
        }
        Invoke-Logged $git @('-C', $checkout, 'checkout', '--', 'pyproject.toml') -FailCode 2 | Out-Null
    }
    $spacyModel = 'https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl'
    Invoke-Logged $uv (@('pip', 'install', '--python', $renderPython,
        '--reinstall-package', 'kokoro', '--reinstall-package', 'kokoro-onnx', '--reinstall-package', 'misaki') + $wheels +
        @('torch>=2.15,<3', 'spacy>=3.8.18,<3.9', 'edge-tts', 'piper-tts', 'pycparser', 'pillow', 'pymupdf', $spacyModel)) -FailCode 2 | Out-Null
    Invoke-Logged $uv @('pip', 'check', '--python', $renderPython) -FailCode 2 | Out-Null
    $receipt | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $prefix 'a2swe-speech-wheels.json') -Encoding utf8NoBOM

    Invoke-Logged $renderPython @('-c', 'import sys; from pathlib import Path; root = Path(sys.argv[1]); sys.path.insert(0, str(root / "scripts")); import speech_runtime as runtime; runtime.configure_native_libraries(); import onnxruntime, soundfile, kokoro, kokoro_onnx, misaki; assert "CPUExecutionProvider" in onnxruntime.get_available_providers(); runtime.fork_provenance(root, "kokoro_onnx"); print(sys.version.split()[0], onnxruntime.__version__, onnxruntime.get_available_providers())', $template) -FailCode 2 | Out-Null

    $models = (Read-Json (Join-Path $RepoRoot 'library\assets\speech\models.json')).models
    $voiceRelease = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0'
    $checkpointRelease = 'https://huggingface.co/hexgrad/Kokoro-82M/resolve/f3ff3571791e39611d31c381e3a41a3af07b4987'
    $speechSourceLock = Join-Path $RepoRoot 'template\speech-sources.json'
    $speechSourceHash = (Get-Sha256 $speechSourceLock).ToLowerInvariant()
    $onnxDestination = Join-Path $env:USERPROFILE $models.KOKORO_ONNX_MODEL.path.Substring(2)
    $onnxValid = (Test-Path -LiteralPath $onnxDestination -PathType Leaf) -and
        ((Get-Sha256 $onnxDestination).ToLowerInvariant() -eq $models.KOKORO_ONNX_MODEL.sha256)
    $onnxSource = $KokoroOnnxModel
    $nodeModelDir = Join-Path $env:LOCALAPPDATA 'a2swe\toolbox\models'
    $nodeOnnxPath = $null
    $nodeReceipt = Join-Path $nodeModelDir 'kokoro-v1.0.export.json'
    $cachedNodeModel = Join-Path $nodeModelDir 'kokoro-v1.0.onnx'
    if (-not $onnxValid -and -not $onnxSource -and (Test-Path -LiteralPath $cachedNodeModel -PathType Leaf) -and
        (Test-Path -LiteralPath $nodeReceipt -PathType Leaf)) {
        $receipt = Read-Json $nodeReceipt
        $cachedHash = (Get-Sha256 $cachedNodeModel).ToLowerInvariant()
        if ($receipt.sourceLockSha256 -eq $speechSourceHash -and $receipt.modelSha256 -eq $cachedHash) {
            $nodeOnnxPath = $cachedNodeModel
            Write-Log 'OK' "Reusing node-local verified ONNX export $nodeOnnxPath"
        }
    }
    if (-not $onnxValid -and -not $onnxSource -and -not $nodeOnnxPath) {
        $exportRoot = Join-Path $script:CacheRoot 'kokoro-onnx'
        $checkpoints = Join-Path $exportRoot 'checkpoints'
        New-Item -ItemType Directory -Force -Path $checkpoints | Out-Null
        foreach ($asset in @(
            @{ Key = 'A2SWE_KOKORO_CONFIG'; Name = 'config.json'; Uri = "$checkpointRelease/config.json" },
            @{ Key = 'A2SWE_KOKORO_WEIGHTS'; Name = 'kokoro-v1_0.pth'; Uri = "$checkpointRelease/kokoro-v1_0.pth" }
        )) {
            $entry = $models.($asset.Key)
            $destination = Join-Path $env:USERPROFILE $entry.path.Substring(2)
            $valid = (Test-Path -LiteralPath $destination -PathType Leaf) -and
                ((Get-Sha256 $destination).ToLowerInvariant() -eq $entry.sha256)
            if (-not $valid) {
                Write-Log 'INFO' "Downloading ONNX export input $($asset.Key)"
                $download = Join-Path $script:CacheRoot $asset.Name
                Invoke-WebRequest -Uri $asset.Uri -OutFile $download -TimeoutSec 600
                if ((Get-Sha256 $download).ToLowerInvariant() -ne $entry.sha256) {
                    Fail "Export input checksum mismatch for $($asset.Key)." 2
                }
                New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
                Copy-Item -LiteralPath $download -Destination $destination -Force
            }
            Copy-Item -LiteralPath $destination -Destination (Join-Path $checkpoints $asset.Name) -Force
        }
        Invoke-Logged $uv @('python', 'install', '3.15') -FailCode 2 | Out-Null
        Write-Log 'INFO' 'Exporting the checksum-pinned normalized Kokoro ONNX model.'
        Invoke-Logged $uv @('run', '--python', '3.15', 'scripts/export.py',
            '-c', 'checkpoints\config.json',
            '-p', 'checkpoints\kokoro-v1_0.pth',
            '-o', 'kokoro-v1.0.onnx',
            '-v', 'am_liam') -WorkingDirectory $exportRoot -FailCode 2 | Out-Null
        $onnxSource = Join-Path $exportRoot 'kokoro-v1.0.onnx'
        $exportHash = (Get-Sha256 $onnxSource).ToLowerInvariant()
        if ($exportHash -ne $models.KOKORO_ONNX_MODEL.sha256) {
            New-Item -ItemType Directory -Force -Path $nodeModelDir | Out-Null
            Copy-Item -LiteralPath $onnxSource -Destination $cachedNodeModel -Force
            $verification = Join-Path $exportRoot 'kokoro-v1.0.verification.json'
            $nodeVerification = Join-Path $nodeModelDir 'kokoro-v1.0.verification.json'
            if (Test-Path -LiteralPath $verification -PathType Leaf) {
                Copy-Item -LiteralPath $verification -Destination $nodeVerification -Force
            }
            [ordered]@{
                schemaVersion = '1.0.0'
                modelSha256 = $exportHash
                registeredSha256 = $models.KOKORO_ONNX_MODEL.sha256
                sourceLockSha256 = $speechSourceHash
                createdAt = (Get-Date).ToString('o')
                reason = 'Verified export stack drifted from the repository registry bytes; use this model only through explicit provenance.'
            } | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath $nodeReceipt -Encoding utf8NoBOM
            $nodeOnnxPath = $cachedNodeModel
            $onnxSource = $null
            Write-Log 'WARN' "Normalized export SHA-256 drifted from the registry; retained node-local verified export: $nodeOnnxPath ($exportHash)"
        } else {
            Write-Log 'OK' 'Normalized Kokoro ONNX export matches the a2swe registry.'
        }
    }
    $modelSpecs = @()
    if (-not $nodeOnnxPath) {
        $modelSpecs += @{ Key = 'KOKORO_ONNX_MODEL'; Source = $onnxSource }
    }
    $modelSpecs += @(
        @{ Key = 'KOKORO_ONNX_VOICES'; Uri = "$voiceRelease/voices-v1.0.bin" },
        @{ Key = 'A2SWE_KOKORO_CONFIG'; Uri = "$checkpointRelease/config.json" },
        @{ Key = 'A2SWE_KOKORO_WEIGHTS'; Uri = "$checkpointRelease/kokoro-v1_0.pth" }
    )
    foreach ($model in $modelSpecs) {
        $entry = $models.($model.Key)
        if ($entry.path -notmatch '^~/(?:Downloads/kokoro-onnx|\.cache/huggingface/hub/models--hexgrad--Kokoro-82M/snapshots/[a-f0-9]{40})/[^/]+$') {
            Fail "Unexpected model registry path for $($model.Key)." 2
        }
        $destination = Join-Path $env:USERPROFILE $entry.path.Substring(2)
        $currentValid = (Test-Path -LiteralPath $destination -PathType Leaf) -and
            ((Get-Sha256 $destination).ToLowerInvariant() -eq $entry.sha256)
        if (-not $currentValid -or $model['Source']) {
            $staged = Join-Path $script:CacheRoot (Split-Path -Leaf $destination)
            if ($model['Source']) {
                Copy-Item -LiteralPath $model['Source'] -Destination $staged -Force
            } elseif ($model['Uri']) {
                Write-Log 'INFO' "Downloading narration asset $($model.Key)"
                Invoke-WebRequest -Uri $model['Uri'] -OutFile $staged -TimeoutSec 600
            } else {
                Fail "Narration asset $($model.Key) has no local source or download URI." 2
            }
            if ((Get-Sha256 $staged) -ne $entry.sha256) { Fail "Model checksum mismatch for $($model.Key)." 2 }
            New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
            Copy-Item -LiteralPath $staged -Destination $destination -Force
        }
        if ((Get-Sha256 $destination) -ne $entry.sha256) { Fail "Installed model checksum mismatch: $destination" 2 }
        Write-Log 'OK' "Verified narration asset $($model.Key)"
    }
    if ($nodeOnnxPath) {
        $voicesPath = Join-Path $env:USERPROFILE $models.KOKORO_ONNX_VOICES.path.Substring(2)
        [Environment]::SetEnvironmentVariable('KOKORO_ONNX_MODEL', $nodeOnnxPath, 'User')
        [Environment]::SetEnvironmentVariable('KOKORO_ONNX_VOICES', $voicesPath, 'User')
        $env:KOKORO_ONNX_MODEL = $nodeOnnxPath
        $env:KOKORO_ONNX_VOICES = $voicesPath
    }

    $semanticRegistry = Join-Path $RepoRoot 'library\assets\semantic\models.json'
    $semantic = (Read-Json $semanticRegistry).models.'a2swe-sentence-embedding'
    $semanticMissing = @($semantic.files.PSObject.Properties.Value | Where-Object {
        -not (Test-Path -LiteralPath (Join-Path $env:USERPROFILE $_.path.Substring(2)))
    })
    if ($semanticMissing.Count) {
        $engine = Join-Path $RepoRoot 'packages\core\src\semantic_embed.py'
        Invoke-Logged $renderPython @('-c', 'import json, runpy, sys; from pathlib import Path; entry = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))["models"]["a2swe-sentence-embedding"]; runpy.run_path(sys.argv[1])["install"](entry)', $engine, $semanticRegistry) -FailCode 2 | Out-Null
    }
    foreach ($asset in $semantic.files.PSObject.Properties.Value) {
        $file = Join-Path $env:USERPROFILE $asset.path.Substring(2)
        if ((Get-Sha256 $file) -ne $asset.sha256) { Fail "Semantic model checksum mismatch: $file" 2 }
    }
    Write-Log 'OK' 'Verified local sentence-embedding model and tokenizer.'

    if ($IncludeGenaidAudio) {
        $gh = Get-Tool @('gh.exe')
        if (-not $gh) {
            Invoke-Winget -Id 'GitHub.cli'
            $gh = Get-Tool @('gh.exe')
        }
        if (-not $gh) { Fail 'GitHub CLI is required to retrieve the optional GenAID Audio package.' 2 }
        $genaid = Join-Path $RepoRoot '.a2swe\genaid-audio'
        # Owned main verified at release preparation. Never execute a moving default branch.
        $genaidCommit = '7a0c6e2d8d59605a1999d76bf9337a97c16f2623'
        $genaidGit = Get-Tool @('git.exe')
        if (-not (Test-Path -LiteralPath (Join-Path $genaid '.git'))) {
            Invoke-Logged $gh @('repo', 'clone', 'DarbotLM/darbot-vllm', $genaid, '--', '--no-checkout', '--depth=1') -FailCode 2 | Out-Null
            Invoke-Logged $genaidGit @('-C', $genaid, 'fetch', '--depth=1', 'origin', $genaidCommit) -FailCode 2 | Out-Null
            Invoke-Logged $genaidGit @('-C', $genaid, 'checkout', '--detach', $genaidCommit) -FailCode 2 | Out-Null
        }
        if ((& $genaidGit -C $genaid rev-parse HEAD) -ne $genaidCommit) { Fail "GenAID Audio must use verified source commit $genaidCommit. Preserve local changes and provision a separate clean checkout." 2 }
        $sitePackages = & $renderPython -c 'import sysconfig; print(sysconfig.get_path("purelib"))'
        $linkPath = Join-Path $sitePackages 'a2swe_genaid_audio.pth'
        Set-Content -LiteralPath $linkPath -Value @($genaid, (Join-Path $template 'scripts'),
            'import speech_runtime; speech_runtime.configure_native_libraries()') -Encoding utf8NoBOM
        Invoke-Logged $renderPython @('-c', 'import soundfile; from genaid_audio.agentyankers import load_example_bundle; print(type(load_example_bundle()).__name__)') -FailCode 2 | Out-Null
        Write-Log 'OK' 'Verified the local GenAID Audio package.'
    }
    if (-not (Test-Path -LiteralPath (Join-Path $template 'node_modules\@remotion\cli\remotion-cli.js'))) {
        Install-Node
        Invoke-Logged (Get-Npm) @('--prefix', 'template', 'ci') -FailCode 2 | Out-Null
    }
}
function Initialize-GateTools {
    if ($script:GateToolsReady) { return }
    Install-Node
    Install-Python
    Install-Ffmpeg
    # Build and Package run without Deps, and a new shell may not have rustup's bin on PATH.
    $cargoBin = Join-Path ($(if ($env:CARGO_HOME) { $env:CARGO_HOME } else { Join-Path $env:USERPROFILE '.cargo' })) 'bin'
    if (-not (Get-Tool @('cargo.exe')) -and (Test-Path -LiteralPath (Join-Path $cargoBin 'cargo.exe'))) { Add-PathPrefix $cargoBin }
    $script:GateToolsReady = $true
}
function Invoke-Deps {
    Write-Log 'STEP' '== Deps =='
    # VS 2022 Build Tools are the only dependency that needs elevation. Check them
    # before any download so an unelevated run without them stops in seconds.
    if (-not (Initialize-Msvc) -and -not (Test-ToolboxElevated)) {
        Fail "Visual Studio 2022 Build Tools (C++ workload) are not installed and this session is not elevated. From an elevated prompt run: $script:MsvcBuildToolsInstallCommand, then rerun -Step Deps." 2
    }
    Invoke-HostUpgrade
    if (-not (Get-Tool @('git.exe'))) { Invoke-Winget -Id 'Git.Git' }
    Write-Log 'OK' "git -> $(Get-Tool @('git.exe')) ($((& git --version)))"
    Initialize-GateTools
    Test-WindowsSdk
    Test-Rust
    $edgeClients = @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients',
        'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients', 'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients')
    $webview = Get-ItemProperty -Path ($edgeClients | ForEach-Object { "$_\*" }) -ErrorAction SilentlyContinue |
        Where-Object { $_.PSObject.Properties['name'] -and $_.name -eq 'Microsoft Edge WebView2 Runtime' } |
        Select-Object -First 1
    if (-not $webview) { Invoke-Winget -Id 'Microsoft.EdgeWebView2Runtime' -Machine }
    Write-Log 'OK' 'WebView2 runtime dependency ready.'
    if ($SkipRenderDeps) {
        Write-Log 'WARN' 'Locked Python renderer dependencies skipped (-SkipRenderDeps).'
    } else {
        Install-RenderDependencies
    }
    if (-not $SkipAgentSync) { Sync-CopilotAgents }
}

# ---------------------------------------------------------------- Clean
function Get-A2sweProcesses {
    $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $installed = Get-InstalledExe
    $registered = [Environment]::GetEnvironmentVariable('A2SWE_WORKSPACE', 'User')
    $selectedInstall = $registered -and [IO.Path]::GetFullPath($registered).TrimEnd('\') -ieq [IO.Path]::GetFullPath($RepoRoot).TrimEnd('\')
    $prefix = [IO.Path]::GetFullPath($script:TargetDir).TrimEnd('\') + '\'
    foreach ($process in (Get-CimInstance Win32_Process -Filter "Name='a2swe.exe' OR Name='a2swe-desktop.exe'")) {
        if (-not $process.ExecutablePath) { continue }
        $selected = $process.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase) -or
            ($selectedInstall -and $installed -and $process.ExecutablePath -ieq $installed.FullName)
        if ($selected) {
            $identity = Invoke-CimMethod -InputObject $process -MethodName GetOwnerSid
            if ($identity.ReturnValue -ne 0) { Fail "Cannot establish ownership of application PID $($process.ProcessId); refusing to stop it." }
            if ($identity.Sid -eq $owner) { Get-Process -Id $process.ProcessId -ErrorAction SilentlyContinue }
        }
    }
}
function Stop-A2swe {
    foreach ($p in @(Get-A2sweProcesses)) {
        Write-Log 'INFO' "Stopping PID $($p.Id) $($p.ProcessName) $($p.Path)"
        Stop-Process -Id $p.Id -Force -ErrorAction Stop
    }
    $scriptPath = (Join-Path $RepoRoot 'library\integrations\copilot\desktop.ts').Replace('\', '/')
    $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $bridges = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object {
        $_.CommandLine -and $_.CommandLine.Replace('\', '/').Contains($scriptPath, [StringComparison]::OrdinalIgnoreCase)
    }
    foreach ($bridge in @($bridges)) {
        $identity = Invoke-CimMethod -InputObject $bridge -MethodName GetOwnerSid
        if ($identity.ReturnValue -ne 0) { Fail "Cannot establish ownership of bridge PID $($bridge.ProcessId); refusing to stop it." }
        if ($identity.Sid -eq $owner) {
            Write-Log 'INFO' "Stopping selected-workspace bridge PID $($bridge.ProcessId)"
            Stop-Process -Id $bridge.ProcessId -Force -ErrorAction Stop
        }
    }
}
function Remove-IfExists([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return }
    $separator = [IO.Path]::DirectorySeparatorChar
    $repo = [IO.Path]::GetFullPath($RepoRoot).TrimEnd($separator) + $separator
    $resolved = (Resolve-Path -LiteralPath $Path).ProviderPath
    if (-not $resolved.StartsWith($repo, [StringComparison]::OrdinalIgnoreCase)) {
        Fail "Cleanup target is outside the checkout: $resolved"
    }
    for ($item = Get-Item -LiteralPath $resolved -Force; $item.FullName -ne $repo.TrimEnd($separator); $item = $item.Parent) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { Fail "Cleanup target crosses a reparse point: $($item.FullName)" }
    }
    Write-Log 'INFO' "Removing $resolved"
    Remove-Item -LiteralPath $resolved -Recurse -Force
}
function Invoke-Clean {
    Write-Log 'STEP' '== Clean =='
    Stop-A2swe
    foreach ($rel in 'node_modules', 'docs\node_modules', 'docs\build', 'docs\.docusaurus', 'library\integrations\copilot\node_modules', 'apps\desktop\node_modules', 'apps\desktop\dist', 'apps\desktop\src-tauri\target') {
        Remove-IfExists (Join-Path $RepoRoot $rel)
    }
}
function Initialize-BuildCache([string[]]$Steps) {
    $toolboxRoot = Join-Path $RepoRoot '.a2swe\toolbox'
    $script:DisposableBuildStaging = [bool]($Steps | Where-Object { $_ -in 'Deps', 'HostUpgrade', 'FrameworkUpgrade', 'RenderDeps' })
    $script:CacheRoot = if ($script:DisposableBuildStaging) {
        Join-Path $toolboxRoot ('staging-' + [guid]::NewGuid().ToString('N'))
    } else { Join-Path $toolboxRoot 'downloads' }
    [IO.Directory]::CreateDirectory($script:CacheRoot) | Out-Null
    $env:npm_config_cache = Join-Path $toolboxRoot 'npm-cache'
    $env:npm_config_prefer_online = 'false'
    if ($Steps -contains 'Build') { $env:CARGO_TARGET_DIR = $script:TargetDir }
    Write-Log 'INFO' "Repository build files: $script:CacheRoot; npm cache: $env:npm_config_cache"
}

# ---------------------------------------------------------------- Uprev
function Get-NextVersion([string]$Current) {
    if ($Version) {
        if ($Version -notmatch '^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$') { Fail "-Version must be MAJOR.MINOR.PATCH, got '$Version'." }
        if (@($Version.Split('.') | Where-Object { [int]$_ -gt 65535 }).Count -gt 0) {
            Fail 'Each Windows package version component must be between 0 and 65535.'
        }
        if ([version]$Version -lt [version]$Current) { Fail "Cannot uprev $Current to earlier version $Version." }
        return $Version
    }
    if ($Current -notmatch '^(\d+)\.(\d+)\.(\d+)$') { Fail "Cannot uprev non-plain semantic version '$Current'." }
    $ma = [int]$Matches[1]; $mi = [int]$Matches[2]; $pa = [int]$Matches[3]
    switch ($Bump) { 'Major' { "$($ma + 1).0.0" } 'Minor' { "$ma.$($mi + 1).0" } default { "$ma.$mi.$($pa + 1)" } }
}
function Get-VersionSources {
    $v = '(\d+\.\d+\.\d+)'
    @(
        @{ File = 'package.json'; Pattern = '^(\{\s*\r?\n\s*"name": "a2swe",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'package-lock.json'; Pattern = '^(\{\s*\r?\n\s*"name": "a2swe",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'package-lock.json'; Pattern = '("": \{\s*\r?\n\s*"name": "a2swe",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'package-lock.json'; Pattern = '("packages/core": \{\s*\r?\n\s*"name": "@a2swe/core",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'packages\core\package.json'; Pattern = '("name": "@a2swe/core",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'apps\desktop\package.json'; Pattern = '("name": "a2swe-desktop",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'apps\desktop\package-lock.json'; Pattern = '("name": "a2swe-desktop",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 2 },
        @{ File = 'library\integrations\copilot\package.json'; Pattern = '^(\{\s*\r?\n\s*"name": "[^"]+",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'library\integrations\copilot\package-lock.json'; Pattern = '^(\{\s*\r?\n\s*"name": "[^"]+",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'library\integrations\copilot\package-lock.json'; Pattern = '("": \{\s*\r?\n\s*"name": "[^"]+",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'apps\desktop\src-tauri\Cargo.toml'; Pattern = '(name = "a2swe-desktop"\r?\nversion = ")' + $v + '"'; Count = 1 },
        @{ File = 'apps\desktop\src-tauri\Cargo.lock'; Pattern = '(name = "a2swe-desktop"\r?\nversion = ")' + $v + '"'; Count = 1 },
        @{ File = 'apps\desktop\src-tauri\tauri.conf.json'; Pattern = '("productName": "a2swe",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
        @{ File = 'apps\native\A2swe.Protocol\A2swe.Protocol.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Runtime\A2swe.Runtime.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Pipeline\A2swe.Pipeline.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Codecs\A2swe.Codecs.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Plugin.Copilot\A2swe.Plugin.Copilot.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Plugin.Desktop\A2swe.Plugin.Desktop.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Plugin.GenAudio\A2swe.Plugin.GenAudio.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Plugin.WinForms\A2swe.Plugin.WinForms.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Plugin.WinGpu\A2swe.Plugin.WinGpu.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Plugin.Yumlog\A2swe.Plugin.Yumlog.fsproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'apps\native\A2swe.Plugin\A2swe.Plugin.csproj'; Pattern = '(<Version>)' + $v + '</Version>'; Count = 1 },
        @{ File = 'library\plugins\a2swe\plugin.json'; Pattern = '("productVersion": ")' + $v + '"'; Count = 1 },
        @{ File = 'library\integrations\copilot\mcp-server.ts'; Pattern = "(name: 'a2swe-core', version: ')" + $v + "'"; Count = 1 }
    )
}
function Get-VersionReport {
    foreach ($s in Get-VersionSources) {
        $text = [IO.File]::ReadAllText((Join-Path $RepoRoot $s.File))
        $found = [regex]::Matches($text, $s.Pattern, 'Multiline')
        if ($found.Count -ne $s.Count) { Fail "Version source pattern drifted in $($s.File): expected $($s.Count) match(es), found $($found.Count)." 4 }
        foreach ($m in $found) { [pscustomobject]@{ File = $s.File; Version = $m.Groups[2].Value } }
    }
}
function Invoke-Uprev {
    Write-Log 'STEP' '== Uprev =='
    $report = @(Get-VersionReport)
    $distinct = @($report.Version | Sort-Object -Unique)
    if ($distinct.Count -ne 1) { Fail "Version sources disagree before uprev: $(($report | ForEach-Object { "$($_.File)=$($_.Version)" }) -join ', ')" 4 }
    $current = $distinct[0]
    $next = Get-NextVersion $current
    if ($next -eq $current) { Write-Log 'INFO' "Version already $current; nothing to bump."; return }
    Write-Log 'INFO' "Uprev $current -> $next ($Bump)"
    $utf8 = New-Object Text.UTF8Encoding($false)
    foreach ($group in (Get-VersionSources | Group-Object { $_.File })) {
        $path = Join-Path $RepoRoot $group.Name
        $text = [IO.File]::ReadAllText($path)
        foreach ($s in $group.Group) { $text = [regex]::Replace($text, $s.Pattern, ('${1}' + $next + $(if ($s.File -like '*.ts') { "'" } elseif ($s.File -match '\.[cf]sproj$') { '</Version>' } else { '"' })), 'Multiline') }
        [IO.File]::WriteAllText($path, $text, $utf8)
        Write-Log 'OK' "Updated $($group.Name)"
    }
    $after = @((Get-VersionReport).Version | Sort-Object -Unique)
    if ($after.Count -ne 1 -or $after[0] -ne $next) { Fail "Uprev verification failed: $($after -join ', ')" 4 }
    Write-Log 'OK' "All version sources at $next"
}

$script:FrameworkPackagesInstalled = $false
function Install-FrameworkPackages([int]$FailCode) {
    if ($script:FrameworkPackagesInstalled) { return }
    $npm = Get-Npm
    Invoke-Logged $npm @('ci', '--ignore-scripts') -FailCode $FailCode | Out-Null
    Invoke-Logged $npm @('--prefix', 'library/integrations/copilot', 'ci', '--include=optional', '--ignore-scripts') -FailCode $FailCode | Out-Null
    $script:FrameworkPackagesInstalled = $true
}

# ---------------------------------------------------------------- Gate
function Invoke-Gate {
    Write-Log 'STEP' '== Gate =='
    Stop-A2swe
    Initialize-GateTools
    $npm = Get-Npm
    Install-FrameworkPackages 3
    Invoke-Logged $npm @('run', 'contracts:check') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('run', 'build') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('test') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('--prefix', 'library/integrations/copilot', 'run', 'typecheck') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('--prefix', 'library/integrations/copilot', 'test') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('run', 'assets:proof') -FailCode 3 | Out-Null
    if (-not $SkipDocs) {
        Invoke-Logged $npm @('--prefix', 'docs', 'ci') -FailCode 3 | Out-Null
        Invoke-Logged $npm @('--prefix', 'docs', 'run', 'typecheck') -FailCode 3 | Out-Null
        Invoke-Logged $npm @('--prefix', 'docs', 'run', 'build') -FailCode 3 | Out-Null
        Invoke-Logged $npm @('--prefix', 'docs', 'test') -FailCode 3 | Out-Null
    } else { Write-Log 'INFO' 'Docs gate skipped (-SkipDocs).' }
}

# ---------------------------------------------------------------- Build
function New-MsixLogos([string]$ExePath, [string]$AssetsDir) {
    Add-Type -AssemblyName System.Drawing
    New-Item -ItemType Directory -Force -Path $AssetsDir | Out-Null
    $icon = [Drawing.Icon]::ExtractAssociatedIcon($ExePath)
    if (-not $icon) { Fail "Unable to read the icon in $ExePath." 4 }
    $src = $icon.ToBitmap()
    try {
        foreach ($spec in @(@('StoreLogo.png', 50), @('Square44x44Logo.png', 44), @('Square150x150Logo.png', 150))) {
            $bmp = New-Object System.Drawing.Bitmap([int]$spec[1], [int]$spec[1])
            $g = [System.Drawing.Graphics]::FromImage($bmp)
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.DrawImage($src, 0, 0, [int]$spec[1], [int]$spec[1])
            $g.Dispose(); $bmp.Save((Join-Path $AssetsDir $spec[0]), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
        }
    } finally { $src.Dispose(); $icon.Dispose() }
}
function Get-ReleaseExe {
    $conf = Read-Json (Join-Path $script:TauriDir 'tauri.conf.json')
    $names = @()
    if ($conf.PSObject.Properties['mainBinaryName'] -and $conf.mainBinaryName) { $names += "$($conf.mainBinaryName).exe" }
    $names += @('a2swe-desktop.exe', "$($script:ProductName).exe")
    foreach ($n in $names) { $p = Join-Path $script:ReleaseDir $n; if (Test-Path $p) { return (Get-Item $p) } }
    Fail "Release binary not found in $script:ReleaseDir" 4
}
function Initialize-PluginPayload {
    if ($script:PluginPayloadDirectory) { return }
    $configuration = Join-Path $script:BundleDir 'native-configuration'
    $shell = (Get-Process -Id $PID).Path
    Invoke-Logged $shell @('-NoProfile', '-File', (Join-Path $RepoRoot 'scripts\prepare-plugin-payload.ps1'), '-RepoRoot', $RepoRoot, '-OutDirectory', $configuration) -FailCode 4 | Out-Null
    [xml]$project = Get-Content -LiteralPath (Join-Path $RepoRoot 'apps\native\A2swe.Plugin\A2swe.Plugin.csproj') -Raw
    $script:PluginPayloadDirectory = Join-Path $RepoRoot "apps\native\A2swe.Plugin\bin\Release\$($project.Project.PropertyGroup.TargetFramework)\$($project.Project.PropertyGroup.RuntimeIdentifier)\publish"
    $script:PluginPayloadConfig = Join-Path $configuration 'tauri-native-resources.json'
    $script:PluginPayloadManifest = Join-Path $configuration 'plugin-payload.json'
    foreach ($file in (Get-Content -LiteralPath $script:PluginPayloadManifest -Raw | ConvertFrom-Json).files) {
        $source = Join-Path $script:PluginPayloadDirectory $file.name
        if ((Get-Sha256 $source).ToLowerInvariant() -ne $file.sha256) { Fail 'Native payload changed after publish.' 4 }
        Copy-Item -LiteralPath $source -Destination (Join-Path $script:ReleaseDir $file.name) -Force
    }
}
function Get-DesktopPackagePayload([IO.FileInfo]$Exe) {
    Get-CefRuntimePayload $Exe.DirectoryName
    $manifest = Get-Content -LiteralPath $script:PluginPayloadManifest -Raw | ConvertFrom-Json
    foreach ($file in $manifest.files) {
        [pscustomobject]@{ path = $file.name; bytes = $file.bytes; sha256 = $file.sha256 }
    }
    [pscustomobject]@{
        path = $Exe.Name
        bytes = $Exe.Length
        sha256 = (Get-Sha256 $Exe.FullName).ToLowerInvariant()
    }
}
function Invoke-MsixPack([string]$Ver) {
    . (Join-Path $RepoRoot 'scripts/packaging/cef-runtime.ps1')
    Initialize-PluginPayload
    $makeappx = Get-SdkTool 'makeappx.exe'
    if (-not $makeappx) { Fail 'makeappx.exe not found (Windows SDK).' 2 }
    $exe = Get-ReleaseExe
    $payload = @(Get-DesktopPackagePayload $exe)
    $layout = Join-Path $script:MsixDir 'layout'
    Remove-IfExists $script:MsixDir
    New-Item -ItemType Directory -Force -Path $layout | Out-Null
    foreach ($file in $payload) {
        $destination = Join-Path $layout $file.path
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destination)) | Out-Null
        Copy-Item -LiteralPath (Get-DesktopPayloadSource $exe.DirectoryName $file.path) -Destination $destination
    }
    New-MsixLogos $exe.FullName (Join-Path $layout 'Assets')
    $publisher = $script:MsixPublisher
    if ($CertificateThumbprint) {
        $cert = Get-ChildItem -Path Cert:\CurrentUser\My, Cert:\LocalMachine\My -ErrorAction SilentlyContinue | Where-Object Thumbprint -eq $CertificateThumbprint | Select-Object -First 1
        if (-not $cert) { Fail "Certificate $CertificateThumbprint not found in CurrentUser\My or LocalMachine\My. The toolbox does not create or import certificates." 2 }
        $publisher = $cert.Subject
    }
    $pubXml = [Security.SecurityElement]::Escape($publisher)
    $manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
         xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
         xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
         IgnorableNamespaces="uap rescap">
  <Identity Name="$($script:MsixName)" Publisher="$pubXml" Version="$Ver.$MsixRevision" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>a2swe</DisplayName>
    <PublisherDisplayName>a2swe</PublisherDisplayName>
    <Logo>Assets\StoreLogo.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources>
    <Resource Language="en-us" />
  </Resources>
  <Applications>
    <Application Id="a2swe" Executable="$($exe.Name)" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="a2swe" Description="Native a2swe agent console" BackgroundColor="transparent"
                          Square150x150Logo="Assets\Square150x150Logo.png" Square44x44Logo="Assets\Square44x44Logo.png" />
    </Application>
  </Applications>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
"@
    Set-Content -Path (Join-Path $layout 'AppxManifest.xml') -Value $manifest -Encoding UTF8
    $out = Join-Path $script:MsixDir "a2swe_$($Ver)_x64.msix"
    Invoke-Logged $makeappx @('pack', '/d', $layout, '/p', $out, '/o') -FailCode 4 | Out-Null
    if ($CertificateThumbprint) {
        $signtool = Get-SdkTool 'signtool.exe'
        Invoke-Logged $signtool @('sign', '/fd', 'SHA256', '/sha1', $CertificateThumbprint, '/tr', $TimestampUrl, '/td', 'SHA256', $out) -FailCode 4 | Out-Null
    } else {
        Write-Log 'WARN' 'MSIX left unsigned (no -CertificateThumbprint). Install with Add-AppxPackage -AllowUnsigned (Developer Mode / unsigned-package OID publisher).'
    }
    Assert-DesktopArchivePayload $out $payload
    Remove-IfExists $layout
    Add-Artifact 'msix' $out
}
function Invoke-NuGetPackage {
    Write-Log 'STEP' '== A2swe.Plugin NuGet SDK package =='
    if (-not (Get-Tool @('dotnet.exe'))) { Fail '.NET 11 SDK is required to package A2swe.Plugin.' 2 }
    Initialize-PluginPayload
    $exe = Get-ReleaseExe
    $out = Join-Path $script:BundleDir 'nuget'
    New-Item -ItemType Directory -Force -Path $out | Out-Null
    # Public artifact metadata contains names/hashes only, never local paths or connection descriptors.
    $companions = @($script:Artifacts.GetEnumerator() | Where-Object Key -in @('release-exe', 'nsis-setup', 'msix') | ForEach-Object {
        [ordered]@{ kind = $_.Key; name = [IO.Path]::GetFileName($_.Value.Path); bytes = $_.Value.Bytes; sha256 = $_.Value.SHA256.ToLowerInvariant() }
    })
    $companionPath = Join-Path $out 'companion-artifacts.json'
    [IO.File]::WriteAllText($companionPath, (ConvertTo-Json -InputObject $companions -Depth 5), [Text.UTF8Encoding]::new($false))
    $shell = (Get-Process -Id $PID).Path
    Invoke-Logged $shell @('-NoProfile', '-File', (Join-Path $RepoRoot 'scripts\package-plugin-nuget.ps1'),
        '-RepoRoot', $RepoRoot, '-DesktopExe', $exe.FullName, '-OutDirectory', $out, '-CompanionManifest', $companionPath,
        '-PluginPayloadDirectory', $script:PluginPayloadDirectory) -FailCode 4 | Out-Null
    $version = Get-RepoVersion
    Add-Artifact 'nuget' (Join-Path $out "A2swe.Plugin.$version.nupkg")
    Add-Artifact 'nuget-manifest' (Join-Path $out "A2swe.Plugin.$version.release-manifest.json")
}
function Invoke-NugetPack([string]$Ver) {
    . (Join-Path $RepoRoot 'scripts/packaging/cef-runtime.ps1')
    Initialize-PluginPayload
    $exe = Get-ReleaseExe
    $payload = @(Get-DesktopPackagePayload $exe)
    $id = 'A2swe.Desktop'
    $dir = Join-Path $script:BundleDir 'nuget'
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $out = Join-Path $dir "$id.$Ver.nupkg"
    if (Test-Path -LiteralPath $out) { Remove-Item -LiteralPath $out -Force }
    $esc = { param($s) [Security.SecurityElement]::Escape([string]$s) }
    $nuspec = @"
<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://schemas.microsoft.com/packaging/2013/05/nuspec.xsd">
  <metadata>
    <id>$id</id>
    <version>$Ver</version>
    <title>a2swe</title>
    <authors>a2swe</authors>
    <description>$(& $esc 'Native a2swe agent console for Windows x64 (tools/ holds the release executable; the same binary ships in the NSIS, MSI and MSIX packages).')</description>
    <projectUrl>https://github.com/DarbotLM/a2swe</projectUrl>
    <requireLicenseAcceptance>false</requireLicenseAcceptance>
    <tags>a2swe tauri desktop agent windows</tags>
  </metadata>
</package>
"@
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::Open($out, [IO.Compression.ZipArchiveMode]::Create)
    try {
        $write = {
            param([string]$Name, [string]$Text)
            $entry = $zip.CreateEntry($Name, [IO.Compression.CompressionLevel]::Optimal)
            $writer = New-Object IO.StreamWriter($entry.Open(), (New-Object Text.UTF8Encoding($false)))
            try { $writer.Write($Text) } finally { $writer.Dispose() }
        }
        & $write "$id.nuspec" $nuspec
        foreach ($file in $payload) {
            $source = Get-DesktopPayloadSource $exe.DirectoryName $file.path
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $source, "tools/$($file.path)", [IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
        $coreProps = 'package/services/metadata/core-properties/' + [guid]::NewGuid().ToString('N') + '.psmdcp'
        & $write '_rels/.rels' @"
<?xml version="1.0" encoding="utf-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Type="http://schemas.microsoft.com/packaging/2010/07/manifest" Target="/$id.nuspec" Id="R1" />
  <Relationship Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="/$coreProps" Id="R2" />
</Relationships>
"@
        & $write $coreProps @"
<?xml version="1.0" encoding="utf-8"?>
<coreProperties xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns="http://schemas.openxmlformats.org/package/2006/metadata/core-properties">
  <dc:creator>a2swe</dc:creator>
  <dc:description>Native a2swe agent console</dc:description>
  <dc:identifier>$id</dc:identifier>
  <version>$Ver</version>
  <keywords>a2swe tauri desktop agent windows</keywords>
  <lastModifiedBy>a2swe toolbox</lastModifiedBy>
</coreProperties>
"@
        $extensions = $payload | ForEach-Object { [IO.Path]::GetExtension($_.path).TrimStart('.').ToLowerInvariant() } | Sort-Object -Unique
        $payloadContentTypes = ($extensions | ForEach-Object { '  <Default Extension="' + [Security.SecurityElement]::Escape($_) + '" ContentType="application/octet-stream" />' }) -join [Environment]::NewLine
        & $write '[Content_Types].xml' @"
<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="nuspec" ContentType="application/octet" />
$payloadContentTypes
  <Default Extension="psmdcp" ContentType="application/vnd.openxmlformats-package.core-properties+xml" />
</Types>
"@
    } finally { $zip.Dispose() }
    if ($CertificateThumbprint) {
        $dotnet = Get-Tool @('dotnet.exe')
        if (-not $dotnet) { Fail 'dotnet is required to sign the NuGet package.' 4 }
        Invoke-Logged $dotnet @('nuget', 'sign', $out, '--certificate-fingerprint', $CertificateThumbprint, '--timestamper', $TimestampUrl, '--overwrite') -FailCode 4 | Out-Null
    } else {
        Write-Log 'WARN' 'NuGet package left unsigned (no -CertificateThumbprint).'
    }
    Assert-DesktopArchivePayload $out $payload 'tools/'
    Add-Artifact 'nupkg' $out
}
function Invoke-Build {
    Write-Log 'STEP' '== Build =='
    # npm ci replaces native modules the running app's Copilot bridge has loaded (EPERM on Windows).
    Stop-A2swe
    Initialize-GateTools
    if (-not (Get-Tool @('cargo.exe'))) {
        $cargoHome = if ($env:CARGO_HOME -and (Test-Path (Join-Path $env:CARGO_HOME 'bin/cargo.exe'))) { $env:CARGO_HOME } else { Join-Path $env:USERPROFILE '.cargo' }
        Add-PathPrefix (Join-Path $cargoHome 'bin')
        if (-not (Get-Tool @('cargo.exe'))) { Fail 'Cargo is required for the desktop build. Run the Deps step to install Rust.' 2 }
    }
    if (-not $env:CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER -and -not (Initialize-Msvc)) { Fail "No x64 MSVC desktop toolchain found. From an elevated prompt run: $script:MsvcBuildToolsInstallCommand, or run -Step Deps elevated." 2 }
    $npm = Get-Npm
    $ver = Get-RepoVersion
    if (@(Get-VersionReport | Where-Object Version -ne $ver).Count -gt 0) {
        Fail 'Release version sources disagree. Resolve the version mismatch before building.' 4
    }
    Install-FrameworkPackages 4
    Invoke-Logged $npm @('--prefix', 'apps/desktop', 'ci') -FailCode 4 | Out-Null
    Remove-IfExists $script:BundleDir
    $script:PluginPayloadDirectory = $null
    $script:PluginPayloadConfig = $null
    $script:PluginPayloadManifest = $null
    Initialize-PluginPayload
    $env:CARGO_TERM_COLOR = 'never'
    Invoke-Logged $npm @('run', 'tauri', '--', 'build', '--ci', '--config', $script:PluginPayloadConfig, '--bundles', 'nsis,msi', '--', '--locked') -WorkingDirectory $script:DesktopDir -FailCode 4 | Out-Null
    Invoke-Package
}
function Invoke-NativeBuild {
    Write-Log 'STEP' '== Node-independent native build =='
    Install-Dotnet | Out-Null
    if (-not $env:CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER -and -not (Initialize-Msvc)) { Fail "No x64 MSVC desktop toolchain found. From an elevated prompt run: $script:MsvcBuildToolsInstallCommand" 2 }
    $version = Get-RepoVersion
    if (@(Get-VersionReport | Where-Object Version -ne $version).Count -gt 0) { Fail 'Release version sources disagree.' 4 }
    $shell = (Get-Process -Id $PID).Path
    Invoke-Logged $shell @('-NoProfile', '-File', (Join-Path $RepoRoot 'scripts\build-native-webview.ps1'), '-RepoRoot', $RepoRoot) -FailCode 4 | Out-Null
    if (-not (Test-Path -LiteralPath (Join-Path $script:DesktopDir 'dist/index.html'))) { Fail 'Native frontend authoring did not produce the application entrypoint.' 4 }
    Ensure-CargoTauri
    Initialize-PluginPayload
    $override = Get-Content -LiteralPath $script:PluginPayloadConfig -Raw | ConvertFrom-Json -AsHashtable
    $override['build'] = @{ beforeBuildCommand = $null }
    [IO.File]::WriteAllText($script:PluginPayloadConfig, ($override | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
    Invoke-Logged 'cargo' @('tauri', 'build', '--ci', '--config', $script:PluginPayloadConfig, '--bundles', 'nsis', '--', '--locked') -WorkingDirectory $script:DesktopDir -FailCode 4 | Out-Null
    Invoke-Package
    Write-Log 'INFO' 'NativeBuild created the same application UI, native EXE, NSIS, MSIX and SDK package without Node/npm.'
}
function Ensure-CargoTauri {
    $metadata = Invoke-RestMethod 'https://crates.io/api/v1/crates/tauri-cli' -Headers @{ 'User-Agent' = 'a2swe-toolbox' } -TimeoutSec 90
    $latest = $metadata.crate.max_stable_version
    if ($latest -notmatch '^\d+\.\d+\.\d+$') { Fail 'No stable Tauri CLI version returned.' 2 }
    $toolRoot = Join-Path $env:LOCALAPPDATA "a2swe\toolchains\tauri-cli\$latest"
    $binary = Join-Path $toolRoot 'bin\cargo-tauri.exe'
    $candidate = if (Test-Path -LiteralPath $binary) { $binary } else { Get-Tool @('cargo-tauri.exe', 'cargo-tauri') }
    if ($candidate) {
        $detected = (& $candidate --version) -join "`n"
        if ($LASTEXITCODE -eq 0 -and $detected.Trim() -eq "tauri-cli $latest") { Add-PathPrefix (Split-Path -Parent $candidate); Save-ToolReceipt 'tauri-cli' $latest $candidate 'https://crates.io/crates/tauri-cli'; return }
    }
    Write-Log 'INFO' "Installing latest stable tauri-cli $latest from crates.io."
    Invoke-Logged 'cargo' @('install', 'tauri-cli', '--version', $latest, '--locked', '--root', $toolRoot) -FailCode 4 | Out-Null
    Add-PathPrefix (Join-Path $toolRoot 'bin')
    $actual = (& cargo tauri --version) -join "`n"
    if ($LASTEXITCODE -ne 0 -or $actual.Trim() -ne "tauri-cli $latest") { Fail 'Latest stable cargo-tauri failed verification.' 4 }
    Save-ToolReceipt 'tauri-cli' $latest $binary 'https://crates.io/crates/tauri-cli'
}
function Invoke-Package {
    Write-Log 'STEP' '== Package =='
    $ver = Get-RepoVersion
    $exe = Get-ReleaseExe
    $fileVer = $exe.VersionInfo.ProductVersion
    if ($fileVer -notin @($ver, "$ver.0")) { Fail "Release exe ProductVersion '$fileVer' does not match repo version $ver." 4 }
    $setup = Get-ChildItem -Path (Join-Path $script:BundleDir 'nsis') -Filter "*_$($ver)_*-setup.exe" -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $setup) { Fail "NSIS setup for $ver not found under $(Join-Path $script:BundleDir 'nsis')." 4 }
    # The MSI comes from the same tauri build; a Package run against an older NSIS-only build warns instead.
    $msi = Get-ChildItem -Path (Join-Path $script:BundleDir 'msi') -Filter "*_$($ver)_*.msi" -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($CertificateThumbprint) {
        foreach ($installer in @($setup) + @($msi | Where-Object { $_ })) {
            $signer = (Get-AuthenticodeSignature -LiteralPath $installer.FullName).SignerCertificate
            if (-not $signer -or $signer.Thumbprint -ne $CertificateThumbprint) {
                $signtool = Get-SdkTool 'signtool.exe'
                Invoke-Logged $signtool @('sign', '/fd', 'SHA256', '/sha1', $CertificateThumbprint,
                    '/tr', $TimestampUrl, '/td', 'SHA256', $installer.FullName) -FailCode 4 | Out-Null
            }
        }
    }
    Add-Artifact 'release-exe' $exe.FullName
    Add-Artifact 'nsis-setup' $setup.FullName
    if ($msi) { Add-Artifact 'msi' $msi.FullName } else { Write-Log 'WARN' "MSI for $ver not found under $(Join-Path $script:BundleDir 'msi'); run -Step Build to produce it." }
    Invoke-MsixPack $ver
    Invoke-NuGetPackage
    Invoke-NugetPack $ver
}

# ---------------------------------------------------------------- Install / Launch / Verify
function Get-NsisInstall {
    Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
        Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -eq $script:ProductName } | Select-Object -First 1
}
function Get-InstalledExe {
    if ($InstallKind -eq 'Msix') {
        Import-Module Appx -UseWindowsPowerShell -WarningAction SilentlyContinue
        $pkg = Get-AppxPackage -Name $script:MsixName -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $pkg) { return $null }
        return Get-ChildItem -Path $pkg.InstallLocation -Filter '*.exe' -File | Select-Object -First 1
    }
    $reg = Get-NsisInstall
    if (-not $reg) { return $null }
    $dir = $null
    if ($reg.PSObject.Properties['InstallLocation'] -and $reg.InstallLocation) { $dir = $reg.InstallLocation.Trim('"') }
    elseif ($reg.PSObject.Properties['UninstallString'] -and $reg.UninstallString -match '^"?([^"]+?\.exe)') { $dir = Split-Path $Matches[1] -Parent }
    if (-not $dir -or -not (Test-Path $dir)) { return $null }
    return Get-ChildItem -Path $dir -Filter '*.exe' -File | Where-Object { $_.Name -notmatch '^uninstall' } | Select-Object -First 1
}
function Invoke-Install {
    Write-Log 'STEP' "== Install ($InstallKind) =="
    Stop-A2swe
    $ver = Get-RepoVersion
    if ($InstallKind -eq 'Msix') {
        Import-Module Appx -UseWindowsPowerShell -WarningAction SilentlyContinue
        $msix = Get-ChildItem -Path $script:MsixDir -Filter "a2swe_$($ver)_x64.msix" -File -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $msix) { Fail "MSIX for $ver not found; run -Step Build first." 5 }
        $signed = $null -ne (Get-AuthenticodeSignature -FilePath $msix.FullName).SignerCertificate
        Write-Log 'CMD' "Add-AppxPackage -Path $($msix.FullName) -ForceUpdateFromAnyVersion$(if (-not $signed) { ' -AllowUnsigned' })"
        try {
            if ($signed) { Add-AppxPackage -Path $msix.FullName -ForceUpdateFromAnyVersion }
            else { Add-AppxPackage -Path $msix.FullName -ForceUpdateFromAnyVersion -AllowUnsigned }
        } catch { Fail "MSIX install failed: $($_.Exception.Message)" 5 }
    } else {
        $setup = Get-ChildItem -Path (Join-Path $script:BundleDir 'nsis') -Filter "*_$($ver)_*-setup.exe" -File -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $setup) { Fail "NSIS setup for $ver not found; run -Step Build first." 5 }
        Write-Log 'CMD' "$($setup.FullName) /S"
        $p = Start-Process -FilePath $setup.FullName -ArgumentList '/S' -Wait -PassThru
        if ($p.ExitCode -ne 0) { Fail "NSIS installer exited $($p.ExitCode)." 5 }
    }
    $exe = Get-InstalledExe
    if (-not $exe) { Fail 'Installed app executable not found after install.' 5 }
    Invoke-RegisterWorkspace
    Write-Log 'OK' "Installed: $($exe.FullName)"
}
function Invoke-RegisterWorkspace {
    $node = if (-not $NativeOnly) { Get-Node26 }
    $registration = Register-A2sweWorkspace -RepoRoot $RepoRoot -NodePath $node
    Write-Log 'OK' "Workspace registered: $($registration.workspace) -> $($registration.registrationPath)"
}
function Invoke-Launch {
    Write-Log 'STEP' '== Launch =='
    Stop-A2swe
    if ($NativeOnly) {
        $env:A2SWE_NATIVE_ONLY = '1'
        Write-Log 'INFO' 'Launching the native backend without Node/npm/canvas. Unsupported legacy operations remain explicit errors.'
    } else {
        $node = Get-Node26
        if ($node) { Sync-A2sweNodeEnv $node }
        else { Write-Log 'INFO' 'Node is absent; the desktop will use its native backend.' }
    }
    [Environment]::SetEnvironmentVariable('A2SWE_WORKSPACE', $RepoRoot, 'User')
    if ($InstallKind -eq 'Msix') {
        Import-Module Appx -UseWindowsPowerShell -WarningAction SilentlyContinue
        $pkg = Get-AppxPackage -Name $script:MsixName | Select-Object -First 1
        if (-not $pkg) { Fail 'MSIX package not installed.' 6 }
        Start-Process "shell:AppsFolder\$($pkg.PackageFamilyName)!a2swe"
        Start-Sleep -Seconds 2
        $proc = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path -like "$($pkg.InstallLocation)*" } | Select-Object -First 1
        if (-not $proc) { Fail 'MSIX app process did not start.' 6 }
    } else {
        $exe = Get-InstalledExe
        if (-not $exe) { Fail 'Installed app executable not found.' 6 }
        $env:A2SWE_WORKSPACE = $RepoRoot
        $proc = Start-Process -FilePath $exe.FullName -WorkingDirectory $exe.DirectoryName -PassThru
    }
    $script:LaunchedPid = $proc.Id
    Write-Log 'OK' "Launched PID $($proc.Id)"
}
function Invoke-Verify {
    Write-Log 'STEP' '== Verify =='
    $ver = Get-RepoVersion
    $exe = Get-InstalledExe
    if (-not $exe) { Fail 'Installed app executable not found.' 6 }
    $pv = $exe.VersionInfo.ProductVersion
    Write-Log 'INFO' "Installed exe $($exe.FullName) ProductVersion=$pv FileVersion=$($exe.VersionInfo.FileVersion)"
    if ($pv -notin @($ver, "$ver.0")) { Fail "Installed exe version '$pv' != repo $ver." 6 }
    $releaseExe = Get-ChildItem -LiteralPath $script:ReleaseDir -Filter $exe.Name -File -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($releaseExe) {
        $installedHash = if ($InstallKind -eq 'Nsis') { Get-NsisPayloadHash $exe.FullName } else { Get-Sha256 $exe.FullName }
        if ($installedHash -ne (Get-Sha256 $releaseExe.FullName)) {
            Fail 'Installed executable SHA-256 does not match the release build in this checkout.' 6
        }
        Write-Log 'OK' 'Installed executable matches the release payload.'
    }
    if ($InstallKind -eq 'Msix') {
        $pkg = Get-AppxPackage -Name $script:MsixName | Select-Object -First 1
        if ($pkg.Version -ne "$ver.$MsixRevision") { Fail "Appx version $($pkg.Version) != $ver.$MsixRevision" 6 }
        Write-Log 'OK' "Appx package $($pkg.PackageFullName) status=$($pkg.Status)"
    } else {
        $reg = Get-NsisInstall
        if ($reg.DisplayVersion -ne $ver) { Fail "Uninstall registry DisplayVersion $($reg.DisplayVersion) != $ver" 6 }
        Write-Log 'OK' "Uninstall entry DisplayVersion=$($reg.DisplayVersion)"
    }
    $deadline = (Get-Date).AddSeconds($LaunchTimeoutSeconds)
    $proc = $null
    do {
        $proc = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe.FullName -and $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -eq $script:WindowTitle } | Select-Object -First 1
        if ($proc) { break }
        Start-Sleep -Milliseconds 750
    } while ((Get-Date) -lt $deadline)
    if (-not $proc) {
        $any = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe.FullName })
        Fail "No '$($script:WindowTitle)' window within ${LaunchTimeoutSeconds}s (matching processes: $($any.Count); titles: $(($any | ForEach-Object { $_.MainWindowTitle }) -join '|'))." 6
    }
    $proc.Refresh()
    if (-not $proc.Responding) { Fail "PID $($proc.Id) window is not responding." 6 }
    Start-Sleep -Seconds 3
    if ($proc.HasExited) { Fail "PID $($proc.Id) exited during verification (code $($proc.ExitCode))." 6 }
    $webview = @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'a2swe' })
    Write-Log 'OK' "Running PID $($proc.Id) title='$($proc.MainWindowTitle)' responding=$($proc.Responding) webview2 processes=$($webview.Count) ws=$([math]::Round($proc.WorkingSet64 / 1MB))MB"
}

# ---------------------------------------------------------------- main
function Enter-RepositoryLease([string]$Repository,[int]$TimeoutSeconds=30) {
    $lock=Join-Path $Repository '.a2swe\runtime\repository-lease'
    $ownerFile=Join-Path $lock 'owner.json'
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $lock)|Out-Null
    $owner=[ordered]@{pid=$PID;instanceId=[guid]::NewGuid().ToString();acquiredAt=(Get-Date).ToUniversalTime().ToString('o')}
    $deadline=[DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
    while($true){
        try {
            New-Item -ItemType Directory -Path $lock -ErrorAction Stop|Out-Null
            try { [IO.File]::WriteAllText($ownerFile,($owner|ConvertTo-Json -Compress)) }
            catch { Remove-Item -LiteralPath $lock -Recurse -Force; throw }
            return [pscustomobject]@{Path=$lock;InstanceId=$owner.instanceId;Pid=$owner.pid}
        } catch {
            if(-not (Test-Path -LiteralPath $lock -PathType Container)){throw}
            $observed=$null
            try {$observed=Get-Content -LiteralPath $ownerFile -Raw|ConvertFrom-Json} catch {}
            $stale=$false
            if($observed){
                $alive=$false
                try {Get-Process -Id ([int]$observed.pid) -ErrorAction Stop|Out-Null;$alive=$true} catch {}
                $age=[DateTime]::UtcNow-[DateTime]::Parse($observed.acquiredAt).ToUniversalTime()
                $stale=-not $alive -and $age.TotalSeconds -gt 1
            } else {$stale=([DateTime]::UtcNow-((Get-Item -LiteralPath $lock).LastWriteTimeUtc)).TotalSeconds -gt 10}
            if($stale){
                $claimed="$lock.stale-$PID-$([guid]::NewGuid().ToString('N'))"
                try {Rename-Item -LiteralPath $lock -NewName (Split-Path -Leaf $claimed) -ErrorAction Stop}catch{continue}
                $claimedOwner=$null
                try {$claimedOwner=Get-Content -LiteralPath (Join-Path $claimed 'owner.json') -Raw|ConvertFrom-Json}catch{}
                $same=($null -eq $observed -and $null -eq $claimedOwner) -or
                    ($observed -and $claimedOwner -and
                    [string]$observed.instanceId -eq [string]$claimedOwner.instanceId -and
                    [int]$observed.pid -eq [int]$claimedOwner.pid -and
                    ([DateTime]$observed.acquiredAt).ToUniversalTime().Ticks -eq
                    ([DateTime]$claimedOwner.acquiredAt).ToUniversalTime().Ticks)
                if($same){Remove-Item -LiteralPath $claimed -Recurse -Force;continue}
                try {Rename-Item -LiteralPath $claimed -NewName (Split-Path -Leaf $lock) -ErrorAction Stop}catch{}
            }
            if([DateTime]::UtcNow -ge $deadline){throw "A Toolbox, native acceptance, or ACP run owns $Repository."}
            Start-Sleep -Milliseconds 25
        }
    }
}
function Exit-RepositoryLease($Lease) {
    if(-not $Lease -or -not (Test-Path -LiteralPath $Lease.Path -PathType Container)){return}
    try {
        $owner=Get-Content -LiteralPath (Join-Path $Lease.Path 'owner.json') -Raw|ConvertFrom-Json
        if($owner.instanceId -eq $Lease.InstanceId -and [int]$owner.pid -eq [int]$Lease.Pid){Remove-Item -LiteralPath $Lease.Path -Recurse -Force}
    } catch {if(-not (Test-Path -LiteralPath $Lease.Path)){return};throw}
}

function Invoke-Toolbox {
    Initialize-Logging
    try {
        $Step = @(Resolve-ToolboxSteps $Step)
        Initialize-Repository
    } catch {
        $bootstrapCode = if ($_.Exception -is [ToolboxError]) { $_.Exception.Code } else { 1 }
        Write-Log 'ERROR' "$($_.Exception.Message) (exit $bootstrapCode)"
        Write-Host "Log: $script:LogPath" -ForegroundColor Yellow
        Stop-Logging
        exit $bootstrapCode
    }
    $exitCode = 0
    $environmentNames = 'Path', 'INCLUDE', 'LIB', 'LIBPATH', 'WindowsSdkDir', 'WindowsSDKVersion',
        'VCToolsInstallDir', 'CC', 'CARGO_HOME', 'CARGO_TARGET_DIR', 'CARGO_INCREMENTAL', 'CARGO_TERM_COLOR',
        'CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER', 'RUSTC_WRAPPER', 'RUSTC_WORKSPACE_WRAPPER',
        'npm_config_cache', 'npm_config_prefer_online', 'A2SWE_WORKSPACE', 'A2SWE_NODE', 'MAMBA_ROOT_PREFIX',
        'PIP_INDEX_URL', 'UV_DEFAULT_INDEX', 'UV_INDEX_URL', 'UV_SYSTEM_CERTS', 'UV_HTTP_TIMEOUT', 'UV_RETRIES',
        'DOTNET_ROOT', 'A2SWE_PWSH', 'A2SWE_UV', 'A2SWE_NATIVE_ONLY'
    $savedEnvironment = @{}
    foreach ($name in $environmentNames) { $savedEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
    $repoPath = (Resolve-Path -LiteralPath $RepoRoot).ProviderPath.ToUpperInvariant()
    $digest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($repoPath)))
    $mutex = [Threading.Mutex]::new($false, "Local\a2swe-toolbox-$digest")
    $ownsMutex = $false
    $toolsMutex = $null
    $ownsToolsMutex = $false
    $repositoryLease=$null
    try {
        try { $ownsMutex = $mutex.WaitOne(1000) }
        catch [Threading.AbandonedMutexException] { $ownsMutex = $true }
        if (-not $ownsMutex) {
            Write-Log 'WARN' "The local PowerShell session mutex is held; the repository lease remains authoritative for $RepoRoot."
        }
        $repositoryLease=Enter-RepositoryLease -Repository $RepoRoot -TimeoutSeconds 0
        Update-SessionPath
        $steps = if ($Step -contains 'All') {
            @('Deps', 'Clean', 'Uprev', 'Gate', 'Build', 'Install', 'Launch', 'Verify')
        } elseif ($Step -contains 'Node') {
            @('Deps', 'Gate', 'Build', 'Install', 'Launch', 'Verify')
        } else { $Step }
        if ($SkipClean) { $steps = @($steps | Where-Object { $_ -ne 'Clean' }) }
        if ($NoUprev) { $steps = @($steps | Where-Object { $_ -ne 'Uprev' }) }
        if ($steps | Where-Object { $_ -in 'Deps', 'HostUpgrade', 'FrameworkUpgrade', 'AgentSync', 'RenderDeps' }) {
            $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
            $toolsMutex = [Threading.Mutex]::new($false, "Global\a2swe-user-tools-$sid")
            try { $ownsToolsMutex = $toolsMutex.WaitOne(0) }
            catch [Threading.AbandonedMutexException] { $ownsToolsMutex = $true }
            if (-not $ownsToolsMutex) { Fail 'Another toolbox checkout is changing this user''s shared tool installations.' 2 }
        }
        Write-Log 'INFO' "RepoRoot=$RepoRoot Steps=$($steps -join ',') InstallKind=$InstallKind Python=$PythonVersion Log=$script:LogPath"
        if ((Get-Tool @('git.exe')) -and (Test-Path -LiteralPath (Join-Path $RepoRoot '.git'))) {
            Write-Log 'INFO' "git HEAD $((git -C $RepoRoot rev-parse --short HEAD)) branch $((git -C $RepoRoot branch --show-current)); version $(Get-RepoVersion)"
        } else {
            Write-Log 'INFO' "Framework source distribution without Git metadata; version $(Get-RepoVersion)."
        }
        if ($steps | Where-Object { $_ -in 'Deps', 'HostUpgrade', 'FrameworkUpgrade', 'RenderDeps', 'Gate', 'Build', 'NativeBuild' }) { Initialize-BuildCache $steps }
        foreach ($s in $steps) {
            switch ($s) {
                'Deps' { Invoke-Deps } 'RenderDeps' { Install-RenderDependencies }
                'HostUpgrade' { Invoke-HostUpgrade } 'AgentSync' { Sync-CopilotAgents }
                'FrameworkUpgrade' { Invoke-FrameworkUpgrade }
                'Clean' { Invoke-Clean } 'Uprev' { Invoke-Uprev } 'Gate' { Invoke-Gate }
                'Build' { Invoke-Build } 'NativeBuild' { Invoke-NativeBuild } 'Package' { Invoke-Package } 'NuGet' { Invoke-NuGetPackage } 'Install' { Invoke-Install } 'Launch' { Invoke-Launch } 'Verify' { Invoke-Verify } 'Workspace' { Invoke-RegisterWorkspace }
            }
        }
        if ($script:Artifacts.Count -gt 0) { $script:Artifacts.GetEnumerator() | ForEach-Object { Write-Log 'OK' ("{0}: {1} ({2} bytes) SHA256 {3}" -f $_.Key, $_.Value.Path, $_.Value.Bytes, $_.Value.SHA256) } }
        Write-Log 'OK' "Toolbox complete in $([math]::Round(((Get-Date) - $script:RunStartedAt).TotalMinutes, 1)) min. Version $(Get-RepoVersion)."
    } catch {
        $exitCode = if ($_.Exception -is [ToolboxError]) { $_.Exception.Code } else { 1 }
        Write-Log 'ERROR' "$($_.Exception.Message) (exit $exitCode)"
    } finally {
        if ($script:DisposableBuildStaging -and $script:CacheRoot) {
            try { Remove-IfExists $script:CacheRoot }
            catch { Write-Log 'WARN' "Build staging cleanup failed: $($_.Exception.Message)" }
        }
        foreach ($name in $environmentNames) { [Environment]::SetEnvironmentVariable($name, $savedEnvironment[$name], 'Process') }
        if ($repositoryLease) { Exit-RepositoryLease $repositoryLease }
        if ($ownsMutex) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
        if ($ownsToolsMutex) { $toolsMutex.ReleaseMutex() }
        if ($toolsMutex) { $toolsMutex.Dispose() }
        Write-Host "Log: $script:LogPath" -ForegroundColor $(if ($exitCode -eq 0) { 'Green' } else { 'Yellow' })
        Stop-Logging
    }
    exit $exitCode
}

if ($MyInvocation.InvocationName -ne '.') { Invoke-Toolbox }
