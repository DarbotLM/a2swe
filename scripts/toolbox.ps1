#Requires -Version 7.2
<#
.SYNOPSIS
a2swe Windows toolbox: dependencies, uprev, clean no-cache production Tauri build
(native NSIS .exe + MSIX), install, launch and verify, with full logging.

.DESCRIPTION
One entry point for the Windows release workflow of the a2swe desktop app
(apps/desktop, Tauri 2). Modeled on DarbotLM/clippyclaw scripts
(Invoke-ClippyClawTauriNative.ps1 / clippyclaw.ps1): timestamped line log plus
PowerShell transcript, explicit exit-code checks on every external command,
deterministic stop of running instances before install/launch, and a final
verification of the installed, running build.

Steps (run in this order when -Step All, the default):
  Deps     Install/verify Git, Node (>= 24.8), Python (pinned, default 3.15.2,
           with a python3 alias), FFmpeg/FFprobe, Rust/cargo, the MSVC desktop toolchain and the
           Windows SDK packaging tools (makeappx, signtool). The toolbox uses
           official Node archives and WinGet for missing system tools. The renderer
           uses the separate Python version and speech lock in template/.
           Access to the locked private wheel releases uses the active gh login.
  Clean    Stops running a2swe instances, removes node_modules (root, docs,
           Copilot integration, desktop), apps/desktop/dist and the whole
           apps/desktop/src-tauri/target tree. npm uses a fresh, throwaway cache
           directory for this run (deleted at the end) with --prefer-online, so
           no cached npm tarballs are reused. Cargo uses a fresh registry and
           a clean release target for a full run.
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
  Build    npm ci for apps/desktop, then `tauri build --ci --bundles nsis`
           (release, custom-protocol) -> NSIS setup .exe, then runs Package.
  Package  Packs a native MSIX from the current release binary with makeappx.
           The MSIX is signed with
           signtool alongside the NSIS installer when -CertificateThumbprint
           is given (an existing cert
           in your store); otherwise it is an unsigned package whose publisher
           carries the Windows unsigned-package OID, installable with
           Add-AppxPackage -AllowUnsigned (Developer Mode). The toolbox never
           creates, imports or trusts certificates.
  Install  Installs the NSIS .exe silently per-user (default) or the MSIX
           (-InstallKind Msix). Upgrades in place; no side-by-side copies.
  Launch   Starts the installed app.
  Verify   Process alive, main window "a2swe native console" visible and
           responding, installed exe ProductVersion and registry/Appx version
           equal the repo version, artifacts SHA256 written to the log.

Exit codes: 0 ok, 1 unexpected error, 2 dependency needs user action,
3 gate failed, 4 build/package failed, 5 install failed, 6 launch/verify failed.

.EXAMPLE
pwsh -File .\scripts\toolbox.ps1                       # full release run, patch uprev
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
    [ValidateSet('All', 'Deps', 'RenderDeps', 'Clean', 'Uprev', 'Gate', 'Build', 'Package', 'Install', 'Launch', 'Verify')]
    [string[]]$Step = @('All'),

    [ValidateSet('Patch', 'Minor', 'Major')]
    [string]$Bump = 'Patch',
    [string]$Version,
    [switch]$NoUprev,

    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$PythonVersion = '3.15.2',
    [ValidatePattern('^24\.\d+\.\d+$')]
    [string]$NodeVersion = '24.8.0',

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
    [int]$LaunchTimeoutSeconds = 60,

    [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path,
    [string]$LogRoot = (Join-Path $env:LOCALAPPDATA 'a2swe\toolbox\logs'),
    [switch]$Help
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
Set-StrictMode -Version 3.0
if ($Help) { Get-Help $PSCommandPath -Detailed; return }

# ---------------------------------------------------------------- constants
$script:ProductName   = 'a2swe'
$script:WindowTitle   = 'a2swe native console'
$script:DesktopDir    = Join-Path $RepoRoot 'apps\desktop'
$script:TauriDir      = Join-Path $script:DesktopDir 'src-tauri'
$script:TargetDir     = Join-Path $script:TauriDir 'target'
$script:ReleaseDir    = Join-Path $script:TargetDir 'release'
$script:BundleDir     = Join-Path $script:ReleaseDir 'bundle'
$script:MsixDir       = Join-Path $script:BundleDir 'msix'
$script:MsixName      = 'a2swe.desktop'
$script:MsixPublisher = 'CN=a2swe, O=a2swe, OID.2.25.311729368913984317654407730594956997722=1'
$script:RunStartedAt  = Get-Date
$script:LogPath       = $null
$script:CacheRoot     = $null
$script:Artifacts     = [ordered]@{}
$script:LaunchedPid   = $null
$script:GateToolsReady = $false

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
    $paths = @($script:PathPrefix) + ($script:OriginalPath -split ';') + ($machine -split ';') + ($user -split ';')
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
function Invoke-Winget {
    param([string]$Id, [string]$WingetVersion, [string[]]$Extra = @(), [switch]$Machine)
    $winget = Get-Tool @('winget.exe')
    if (-not $winget) { Fail "winget not available; install $Id manually." 2 }
    $scope = if ($Machine) { 'machine' } else { 'user' }
    $wargs = @('install', '--id', $Id, '--exact', '--source', 'winget', '--scope', $scope,
        '--silent', '--disable-interactivity', '--accept-package-agreements', '--accept-source-agreements') + $Extra
    if ($WingetVersion) { $wargs += @('--version', $WingetVersion) }
    $code = Invoke-Logged -FilePath $winget -Arguments $wargs -AllowFailure
    if ($code -ne 0 -and $code -ne -1978335189) { Fail "WinGet failed to install $Id (exit $code)." 2 }
    Update-SessionPath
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

# ---------------------------------------------------------------- Deps
function Find-PythonExe([string]$Ver) {
    $mm = ($Ver.Split('.')[0..1]) -join ''
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA "Programs\Python\Python$mm\python.exe"),
        (Join-Path $env:ProgramFiles "Python$mm\python.exe"),
        "C:\Python$mm\python.exe"
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) {
            $v = (& $c -c "import platform;print(platform.python_version())" 2>$null)
            if ($v -eq $Ver) { return $c }
            Write-Log 'INFO' "Found $c but version is '$v' (want $Ver)."
        }
    }
    return $null
}
function Install-Python {
    Write-Log 'STEP' "Python $PythonVersion"
    $exe = Find-PythonExe $PythonVersion
    if (-not $exe) {
        $mm = ($PythonVersion.Split('.')[0..1]) -join '.'
        Invoke-Winget -Id "Python.Python.$mm" -WingetVersion $PythonVersion -Extra @('--custom', 'PrependPath=1')
        $exe = Find-PythonExe $PythonVersion
        if (-not $exe) { Fail "Python $PythonVersion still not found after winget install." 2 }
    }
    $dir = Split-Path $exe -Parent
    # Tests and project scripts call `python3`; python.org builds only ship python.exe,
    # and the WindowsApps Store stub would otherwise answer `python3`.
    $py3 = Join-Path $dir 'python3.exe'
    if (-not (Test-Path $py3)) {
        try { New-Item -ItemType HardLink -Path $py3 -Target $exe | Out-Null; Write-Log 'OK' "python3 alias created: $py3" }
        catch { Fail "Could not create python3 alias at $py3 ($($_.Exception.Message)). Run elevated: New-Item -ItemType HardLink -Path '$py3' -Target '$exe'" 2 }
    }
    Add-PathPrefix (Join-Path $dir 'Scripts'); Add-PathPrefix $dir
    $v3 = & python3 -c "import platform;print(platform.python_version())" 2>$null
    if ($v3 -ne $PythonVersion) { Fail "python3 on PATH reports '$v3', expected $PythonVersion." 2 }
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
function Install-Node {
    Write-Log 'STEP' 'Node.js 24'
    $node = Get-Tool @('node.exe')
    $version = if ($node) { ((& $node --version) -replace '^v', '').Trim() }
    if ($version -match '^24\.\d+\.\d+$' -and [version]$version -ge [version]$NodeVersion) {
        Write-Log 'OK' "node -> $node (v$version); npm $((& (Get-Npm) --version))"
        return
    }

    $name = "node-v$NodeVersion-win-x64"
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
}
function Initialize-Msvc {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    $installations = if (Test-Path -LiteralPath $vswhere) {
        (& $vswhere -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -format json | ConvertFrom-Json) |
            Sort-Object { [version]$_.installationVersion } -Descending | Select-Object -ExpandProperty installationPath
    }
    foreach ($installation in $installations) {
        $toolchain = Get-ChildItem -LiteralPath (Join-Path $installation 'VC\Tools\MSVC') -Directory -ErrorAction SilentlyContinue |
            Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'lib\x64\msvcrt.lib') } |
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
    $template = Join-Path $RepoRoot 'template'
    $renderVersion = (Get-Content -LiteralPath (Join-Path $template '.python-version') -Raw).Trim()
    $renderPython = Join-Path $RepoRoot '.venv\Scripts\python.exe'
    if (-not (Test-Path -LiteralPath $renderPython)) {
        Invoke-Logged $uv @('python', 'install', $renderVersion, '--no-cache') -FailCode 2 | Out-Null
        Invoke-Logged $uv @('venv', '.venv', '--python', $renderVersion) -FailCode 2 | Out-Null
    }
    $actual = & $renderPython -c 'import platform; print(platform.python_version())'
    if ($actual -ne $renderVersion) {
        Fail "The existing renderer .venv uses Python $actual. The project lock requires $renderVersion." 2
    }
    $lock = Get-Content -LiteralPath (Join-Path $template 'requirements.lock.txt') -Raw
    $wheelDir = Join-Path $script:CacheRoot 'wheels'
    New-Item -ItemType Directory -Path $wheelDir -Force | Out-Null
    $privateWheels = [regex]::Matches($lock,
        '(?m)^([\w-]+) @ https://github\.com/(dayour/(?:kokoro|kokoro-onnx|misaki))/releases/download/([^/]+)/([^#\s]+\.whl)#sha256=([a-f0-9]{64})(?=\r?$)')
    if ($privateWheels.Count -gt 0) {
        if (-not (Get-Tool @('gh.exe'))) { Invoke-Winget -Id 'GitHub.cli' }
        $gh = Get-Tool @('gh.exe')
        if (-not $gh) { Fail 'GitHub CLI is required for the locked private speech wheels.' 2 }
        foreach ($wheel in $privateWheels) {
            $file = [uri]::UnescapeDataString($wheel.Groups[4].Value)
            if ([IO.Path]::GetFileName($file) -ne $file) { Fail "Invalid locked wheel name: $file" 2 }
            $path = Join-Path $wheelDir $file
            Invoke-Logged $gh @('release', 'download', $wheel.Groups[3].Value, '--repo', $wheel.Groups[2].Value,
                '--pattern', $file, '--dir', $wheelDir) -FailCode 2 | Out-Null
            $hash = $wheel.Groups[5].Value
            if ((Get-Sha256 $path) -ne $hash) { Fail "Locked wheel checksum mismatch for $file." 2 }
            $lock = $lock.Replace($wheel.Value, "$($wheel.Groups[1].Value) @ $(([uri]$path).AbsoluteUri)#sha256=$hash")
        }
    }
    $renderLock = Join-Path $script:CacheRoot 'requirements.lock.txt'
    Set-Content -LiteralPath $renderLock -Value $lock -Encoding utf8NoBOM
    Invoke-Logged $uv @('pip', 'install', '--python', $renderPython,
        '-r', $renderLock) -WorkingDirectory $template -FailCode 2 | Out-Null
    Invoke-Logged $uv @('pip', 'check', '--python', $renderPython) -FailCode 2 | Out-Null

    $models = (Read-Json (Join-Path $RepoRoot 'library\assets\speech\models.json')).models
    $speechRelease = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0'
    foreach ($model in @(
        @{ Key = 'KOKORO_ONNX_MODEL'; File = 'kokoro-v1.0.onnx' },
        @{ Key = 'KOKORO_ONNX_VOICES'; File = 'voices-v1.0.bin' }
    )) {
        $entry = $models.($model.Key)
        $destination = Join-Path $env:USERPROFILE $entry.path.Substring(2)
        if ((Split-Path -Leaf $destination) -ne $model.File -or $entry.path -notmatch '^~/Downloads/kokoro-onnx/[^/]+$') {
            Fail "Unexpected model registry path for $($model.Key)." 2
        }
        if (-not (Test-Path -LiteralPath $destination)) {
            $download = Join-Path $script:CacheRoot $model.File
            Write-Log 'INFO' "Downloading verified narration model $($model.File)"
            Invoke-WebRequest -Uri "$speechRelease/$($model.File)" -OutFile $download -TimeoutSec 300
            if ((Get-Sha256 $download) -ne $entry.sha256) { Fail "Model checksum mismatch for $($model.File)." 2 }
            New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
            Move-Item -LiteralPath $download -Destination $destination
        }
        if ((Get-Sha256 $destination) -ne $entry.sha256) { Fail "Installed model checksum mismatch: $destination" 2 }
        Write-Log 'OK' "Verified narration model $($model.File)"
    }
}
function Initialize-GateTools {
    if ($script:GateToolsReady) { return }
    Install-Node
    Install-Python
    Install-Ffmpeg
    $script:GateToolsReady = $true
}
function Invoke-Deps {
    Write-Log 'STEP' '== Deps =='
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
}

# ---------------------------------------------------------------- Clean
function Get-A2sweProcesses {
    Get-Process -ErrorAction SilentlyContinue | Where-Object {
        $_.ProcessName -in @('a2swe', 'a2swe-desktop') -or ($_.Path -and $_.Path -like "$($script:TargetDir)*")
    }
}
function Stop-A2swe {
    foreach ($p in @(Get-A2sweProcesses)) {
        Write-Log 'INFO' "Stopping PID $($p.Id) $($p.ProcessName) $($p.Path)"
        Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    }
    $bridges = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'integrations[\\/]copilot[\\/]desktop\.ts' -and $_.CommandLine -match 'A2SWE|a2swe' }
    foreach ($b in @($bridges)) { Write-Log 'INFO' "Stopping bridge PID $($b.ProcessId)"; Stop-Process -Id $b.ProcessId -Force -ErrorAction SilentlyContinue }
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
    $script:CacheRoot = [IO.Directory]::CreateTempSubdirectory('a2swe-toolbox-').FullName
    $env:npm_config_cache = Join-Path $script:CacheRoot 'npm'
    $env:npm_config_prefer_online = 'true'
    if ($Steps -contains 'Build') {
        $env:CARGO_HOME = Join-Path $script:CacheRoot 'cargo'
        $env:CARGO_TARGET_DIR = $script:TargetDir
        $env:CARGO_INCREMENTAL = '0'
        $env:RUSTC_WRAPPER = ''
        $env:RUSTC_WORKSPACE_WRAPPER = ''
    }
    Write-Log 'INFO' "Temporary npm and Cargo downloads: $script:CacheRoot"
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
        @{ File = 'library\plugins\a2swe\plugin.json'; Pattern = '^(\{\s*\r?\n\s*"name": "[^"]+",\s*\r?\n\s*"version": ")' + $v + '"'; Count = 1 },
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
        foreach ($s in $group.Group) { $text = [regex]::Replace($text, $s.Pattern, ('${1}' + $next + $(if ($s.File -like '*.ts') { "'" } else { '"' })), 'Multiline') }
        [IO.File]::WriteAllText($path, $text, $utf8)
        Write-Log 'OK' "Updated $($group.Name)"
    }
    $after = @((Get-VersionReport).Version | Sort-Object -Unique)
    if ($after.Count -ne 1 -or $after[0] -ne $next) { Fail "Uprev verification failed: $($after -join ', ')" 4 }
    Write-Log 'OK' "All version sources at $next"
}

# ---------------------------------------------------------------- Gate
function Invoke-Gate {
    Write-Log 'STEP' '== Gate =='
    Initialize-GateTools
    $npm = Get-Npm
    Invoke-Logged $npm @('ci', '--ignore-scripts') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('run', 'contracts:check') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('run', 'build') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('test') -FailCode 3 | Out-Null
    Invoke-Logged $npm @('--prefix', 'library/integrations/copilot', 'ci', '--include=optional', '--ignore-scripts') -FailCode 3 | Out-Null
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
function Invoke-MsixPack([string]$Ver) {
    $makeappx = Get-SdkTool 'makeappx.exe'
    if (-not $makeappx) { Fail 'makeappx.exe not found (Windows SDK).' 2 }
    $exe = Get-ReleaseExe
    $layout = Join-Path $script:MsixDir 'layout'
    Remove-IfExists $script:MsixDir
    New-Item -ItemType Directory -Force -Path $layout | Out-Null
    Copy-Item -LiteralPath $exe.FullName -Destination (Join-Path $layout $exe.Name)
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
    Remove-IfExists $layout
    Add-Artifact 'msix' $out
}
function Invoke-Build {
    Write-Log 'STEP' '== Build =='
    Initialize-GateTools
    if (-not $env:CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER -and -not (Initialize-Msvc)) { Fail 'No x64 MSVC desktop toolchain found. Run -Step Deps.' 2 }
    $npm = Get-Npm
    $ver = Get-RepoVersion
    if (@(Get-VersionReport | Where-Object Version -ne $ver).Count -gt 0) {
        Fail 'Release version sources disagree. Resolve the version mismatch before building.' 4
    }
    if (-not (Test-Path (Join-Path $RepoRoot 'node_modules'))) { Invoke-Logged $npm @('ci', '--ignore-scripts') -FailCode 4 | Out-Null }
    if (-not (Test-Path (Join-Path $RepoRoot 'library\integrations\copilot\node_modules'))) { Invoke-Logged $npm @('--prefix', 'library/integrations/copilot', 'ci', '--include=optional', '--ignore-scripts') -FailCode 4 | Out-Null }
    Invoke-Logged $npm @('--prefix', 'apps/desktop', 'ci') -FailCode 4 | Out-Null
    Remove-IfExists $script:BundleDir
    $env:CARGO_TERM_COLOR = 'never'
    Invoke-Logged $npm @('run', 'tauri', '--', 'build', '--ci', '--bundles', 'nsis', '--', '--locked') -WorkingDirectory $script:DesktopDir -FailCode 4 | Out-Null
    Invoke-Package
}
function Invoke-Package {
    Write-Log 'STEP' '== Package =='
    $ver = Get-RepoVersion
    $exe = Get-ReleaseExe
    $fileVer = $exe.VersionInfo.ProductVersion
    if ($fileVer -notin @($ver, "$ver.0")) { Fail "Release exe ProductVersion '$fileVer' does not match repo version $ver." 4 }
    $setup = Get-ChildItem -Path (Join-Path $script:BundleDir 'nsis') -Filter "*_$($ver)_*-setup.exe" -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $setup) { Fail "NSIS setup for $ver not found under $(Join-Path $script:BundleDir 'nsis')." 4 }
    if ($CertificateThumbprint) {
        $signer = (Get-AuthenticodeSignature -LiteralPath $setup.FullName).SignerCertificate
        if (-not $signer -or $signer.Thumbprint -ne $CertificateThumbprint) {
            $signtool = Get-SdkTool 'signtool.exe'
            Invoke-Logged $signtool @('sign', '/fd', 'SHA256', '/sha1', $CertificateThumbprint,
                '/tr', $TimestampUrl, '/td', 'SHA256', $setup.FullName) -FailCode 4 | Out-Null
        }
    }
    Add-Artifact 'release-exe' $exe.FullName
    Add-Artifact 'nsis-setup' $setup.FullName
    Invoke-MsixPack $ver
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
    Write-Log 'OK' "Installed: $($exe.FullName)"
}
function Invoke-Launch {
    Write-Log 'STEP' '== Launch =='
    Stop-A2swe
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
        $portableNode = Join-Path $env:LOCALAPPDATA "a2swe\toolbox\tools\node-v$NodeVersion-win-x64\node.exe"
        if (Test-Path -LiteralPath $portableNode) { $env:A2SWE_NODE = $portableNode }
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
function Invoke-Toolbox {
    Initialize-Logging
    $exitCode = 0
    $environmentNames = 'Path', 'INCLUDE', 'LIB', 'LIBPATH', 'WindowsSdkDir', 'WindowsSDKVersion',
        'VCToolsInstallDir', 'CC', 'CARGO_HOME', 'CARGO_TARGET_DIR', 'CARGO_INCREMENTAL', 'CARGO_TERM_COLOR',
        'CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER', 'RUSTC_WRAPPER', 'RUSTC_WORKSPACE_WRAPPER',
        'npm_config_cache', 'npm_config_prefer_online', 'A2SWE_WORKSPACE', 'A2SWE_NODE'
    $savedEnvironment = @{}
    foreach ($name in $environmentNames) { $savedEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
    $repoPath = (Resolve-Path -LiteralPath $RepoRoot).ProviderPath.ToUpperInvariant()
    $digest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($repoPath)))
    $mutex = [Threading.Mutex]::new($false, "Local\a2swe-toolbox-$digest")
    $ownsMutex = $false
    try {
        if ($Step.Count -ne 1 -or $Step[0] -ne 'RenderDeps') {
            try { $ownsMutex = $mutex.WaitOne(0) }
            catch [Threading.AbandonedMutexException] { $ownsMutex = $true }
            if (-not $ownsMutex) { Fail "A toolbox run already owns $RepoRoot." }
        }
        Update-SessionPath
        $steps = if ($Step -contains 'All') { @('Deps', 'Clean', 'Uprev', 'Gate', 'Build', 'Install', 'Launch', 'Verify') } else { $Step }
        if ($SkipClean) { $steps = @($steps | Where-Object { $_ -ne 'Clean' }) }
        if ($NoUprev) { $steps = @($steps | Where-Object { $_ -ne 'Uprev' }) }
        Write-Log 'INFO' "RepoRoot=$RepoRoot Steps=$($steps -join ',') InstallKind=$InstallKind Python=$PythonVersion Log=$script:LogPath"
        if (Get-Tool @('git.exe')) {
            Write-Log 'INFO' "git HEAD $((git -C $RepoRoot rev-parse --short HEAD)) branch $((git -C $RepoRoot branch --show-current)); version $(Get-RepoVersion)"
        }
        if ($steps | Where-Object { $_ -in 'Deps', 'RenderDeps', 'Gate', 'Build' }) { Initialize-BuildCache $steps }
        foreach ($s in $steps) {
            switch ($s) {
                'Deps' { Invoke-Deps } 'RenderDeps' { Install-RenderDependencies }
                'Clean' { Invoke-Clean } 'Uprev' { Invoke-Uprev } 'Gate' { Invoke-Gate }
                'Build' { Invoke-Build } 'Package' { Invoke-Package } 'Install' { Invoke-Install } 'Launch' { Invoke-Launch } 'Verify' { Invoke-Verify }
            }
        }
        if ($script:Artifacts.Count -gt 0) { $script:Artifacts.GetEnumerator() | ForEach-Object { Write-Log 'OK' ("{0}: {1} ({2} bytes) SHA256 {3}" -f $_.Key, $_.Value.Path, $_.Value.Bytes, $_.Value.SHA256) } }
        Write-Log 'OK' "Toolbox complete in $([math]::Round(((Get-Date) - $script:RunStartedAt).TotalMinutes, 1)) min. Version $(Get-RepoVersion)."
    } catch {
        $exitCode = if ($_.Exception -is [ToolboxError]) { $_.Exception.Code } else { 1 }
        Write-Log 'ERROR' "$($_.Exception.Message) (exit $exitCode)"
    } finally {
        if ($script:CacheRoot) {
            try {
                $tempRoot = ([IO.Path]::GetTempPath()).TrimEnd('\')
                $cache = Get-Item -LiteralPath $script:CacheRoot -Force
                if ($cache.Parent.FullName -eq $tempRoot -and $cache.Name -like 'a2swe-toolbox-*' -and
                    -not ($cache.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                    Remove-Item -LiteralPath $cache.FullName -Recurse -Force
                }
            } catch { Write-Log 'WARN' "Temporary cache cleanup failed: $($_.Exception.Message)" }
        }
        foreach ($name in $environmentNames) { [Environment]::SetEnvironmentVariable($name, $savedEnvironment[$name], 'Process') }
        if ($ownsMutex) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
        Write-Host "Log: $script:LogPath" -ForegroundColor $(if ($exitCode -eq 0) { 'Green' } else { 'Yellow' })
        Stop-Logging
    }
    exit $exitCode
}

Invoke-Toolbox
