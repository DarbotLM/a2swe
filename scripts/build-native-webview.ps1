#Requires -Version 7.2
[CmdletBinding()]
param(
    [string]$RepoRoot = (Split-Path $PSScriptRoot),
    [string]$OutputDirectory,
    [uri]$Registry
)
$ErrorActionPreference = 'Stop'
if ($Registry -and (!$Registry.IsAbsoluteUri -or $Registry.Scheme -ne 'https' -or $Registry.UserInfo -or $Registry.Query -or $Registry.Fragment -or !$Registry.AbsoluteUri.EndsWith('/'))) {
    throw 'Registry must be an absolute HTTPS base URL ending in /, without credentials, query, or fragment.'
}
$root = (Resolve-Path -LiteralPath $RepoRoot).Path
$desktop = Join-Path $root 'apps/desktop'
$dist = if ($OutputDirectory) { [IO.Path]::GetFullPath($OutputDirectory) } else { Join-Path $desktop 'dist' }
$sources = Get-Content -LiteralPath (Join-Path $root 'scripts/packaging/webview-sources.json') -Raw | ConvertFrom-Json
$architecture = [Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToLowerInvariant()
if ($architecture -notin 'x64', 'arm64') { throw "Unsupported native WebView build architecture: $architecture" }
$lock = (Get-Content -LiteralPath (Join-Path $desktop 'package-lock.json') -Raw | ConvertFrom-Json -AsHashtable).packages
$stage = Join-Path ([IO.Path]::GetTempPath()) ('a2swe-webview-' + [Guid]::NewGuid().ToString('n'))
$stage = [IO.Path]::GetFullPath($stage)
New-Item -ItemType Directory -Path $stage | Out-Null
try {
    $web = Join-Path $stage 'apps/desktop'
    $core = Join-Path $stage 'packages/core/src'
    $library = Join-Path $stage 'library'
    New-Item -ItemType Directory -Path $web,$core,$library | Out-Null
    Copy-Item -LiteralPath (Join-Path $desktop 'src') -Destination $web -Recurse
    Copy-Item -LiteralPath (Join-Path $desktop 'tsconfig.json') -Destination $web
    Copy-Item -LiteralPath (Join-Path $root 'packages/core/src/audience-types.ts'),(Join-Path $root 'packages/core/src/project-output-card.ts') -Destination $core
    # NewProject.tsx bundles the shared media preset catalog by value; keep its repo-relative path.
    Copy-Item -LiteralPath (Join-Path $root 'library/media-presets.json') -Destination $library
    foreach ($package in $sources) {
        $name = $package.name.Replace('@esbuild/win32-x64', "@esbuild/win32-$architecture")
        $entry = $lock['node_modules/' + $name]
        if (!$entry -or !$entry.version -or $entry.integrity -notmatch '^sha512-') { throw "Verified desktop dependency missing for $name." }
        $source = [uri]$entry.resolved
        if ($source.Scheme -ne 'https' -or $source.UserInfo -or !$source.IsAbsoluteUri) { throw "Invalid registry URL for $name" }
        # A mirror changes location, not the verified resolution shared with npm.
        if ($Registry) {
            $tarball = $name + '/-/' + ($name.Split('/')[-1]) + '-' + $entry.version + '.tgz'
            $source = [uri]::new($Registry, $tarball)
        }
        $archive = Join-Path $stage 'package.tgz'
        try {
            Invoke-WebRequest -Uri $source -OutFile $archive -TimeoutSec 90
        } catch {
            $node = $env:A2SWE_NODE
            if (!$node) { $node = (Get-Command node.exe,node -ErrorAction SilentlyContinue | Select-Object -First 1).Source }
            if (!$node -or !(Test-Path -LiteralPath $node)) { throw "Package HTTPS transport failed and no verified Node transport is available: $($_.Exception.Message)" }
            $download = @'
const { writeFileSync } = require('node:fs');
const [url, target] = process.argv.slice(1);
fetch(url, { redirect: 'follow' }).then(async response => {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  writeFileSync(target, Buffer.from(await response.arrayBuffer()));
}).catch(error => { console.error(error); process.exit(1); });
'@
            & $node -e $download $source $archive
            if ($LASTEXITCODE -ne 0) { throw "Verified Node package transport failed: $source" }
        }
        $integrity = 'sha512-' + [Convert]::ToBase64String([Security.Cryptography.SHA512]::HashData([IO.File]::ReadAllBytes($archive)))
        if ($integrity -cne $entry.integrity) { throw "Browser dependency SHA-512 mismatch for $name." }
        $entries = @(& tar.exe -tzf $archive)
        if ($LASTEXITCODE -ne 0 -or !$entries.Count -or ($entries | Where-Object { $_ -notmatch '^package(/|$)' -or $_ -match '(^|/)\.\.(/|$)|[\\:]' })) { throw 'Unexpected browser archive path.' }
        $packageDir = Join-Path $stage ('node_modules/' + $name)
        New-Item -ItemType Directory -Path $packageDir -Force | Out-Null
        & tar.exe -xzf $archive --strip-components=1 -C $packageDir
        if ($LASTEXITCODE -ne 0) { throw "Cannot extract $name" }
    }
    $assets = Join-Path $stage 'out/assets'
    New-Item -ItemType Directory -Path $assets | Out-Null
    $compiler = Join-Path $stage "node_modules\@esbuild\win32-$architecture\esbuild.exe"
    & $compiler (Join-Path $web 'src/main.tsx') '--bundle' '--minify' '--format=esm' '--platform=browser' '--target=chrome120' '--jsx=automatic' '--external:/brand/*' '--define:process.env.NODE_ENV="production"' "--outdir=$assets" '--entry-names=app-[hash]' '--legal-comments=eof'
    if ($LASTEXITCODE -ne 0) { throw 'Native WebView compilation failed.' }
    $js = @(Get-ChildItem -LiteralPath $assets -Filter '*.js')
    $css = @(Get-ChildItem -LiteralPath $assets -Filter '*.css')
    if ($js.Count -ne 1 -or $css.Count -ne 1) { throw 'Expected one JavaScript bundle and one stylesheet.' }
    $entryHtml = [IO.File]::ReadAllText((Join-Path $desktop 'index.html'))
    $old = '<script type="module" src="/src/main.tsx"></script>'
    if (!$entryHtml.Contains($old)) { throw 'Desktop HTML entry has changed. Check the native bundle entry.' }
    $html = $entryHtml.Replace($old, ('<link rel="stylesheet" href="/assets/'+$css[0].Name+'"/><script type="module" src="/assets/'+$js[0].Name+'"></script>'))
    New-Item -ItemType Directory -Path (Join-Path $dist 'assets') -Force | Out-Null
    Copy-Item -LiteralPath $js[0].FullName,$css[0].FullName -Destination (Join-Path $dist 'assets') -Force
    Copy-Item -LiteralPath (Join-Path $desktop 'public/brand') -Destination $dist -Recurse -Force
    [IO.File]::WriteAllText((Join-Path $dist 'index.html'),$html,[Text.UTF8Encoding]::new($false))
    Write-Output "Native WebView built from source using esbuild $(& $compiler --version). JS SHA-256 $((Get-FileHash -LiteralPath $js[0].FullName).Hash)."
} finally {
    $temporaryRoot=[IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\','/')
    if ([IO.Path]::GetDirectoryName($stage) -ne $temporaryRoot -or [IO.Path]::GetFileName($stage) -notmatch '^a2swe-webview-[0-9a-f]{32}$') { throw 'Invalid temporary WebView build directory.' }
    Remove-Item -LiteralPath $stage -Recurse -Force
}
