function Get-CefRuntimePaths {
    # The CEF bundler selects these files for the Windows en-US installers.
    @(
        'bootstrap.exe', 'bootstrapc.exe', 'chrome_elf.dll', 'libcef.dll'
        'd3dcompiler_47.dll', 'dxcompiler.dll', 'vulkan-1.dll'
        'vk_swiftshader.dll', 'vk_swiftshader_icd.json', 'icudtl.dat'
        'v8_context_snapshot.bin', 'resources.pak', 'chrome_100_percent.pak', 'chrome_200_percent.pak'
        'locales/en-US.pak', 'locales/en-US_FEMININE.pak', 'locales/en-US_MASCULINE.pak', 'locales/en-US_NEUTER.pak'
        'CREDITS.html', 'CEF-LICENSE.txt'
    )
}

function Get-DesktopPayloadSource([string]$Directory, [string]$RelativePath) {
    if ($RelativePath -ceq 'CEF-LICENSE.txt') { return Join-Path $PSScriptRoot $RelativePath }
    $source = Join-Path $Directory $RelativePath
    if ($RelativePath -ceq 'CREDITS.html' -and -not (Test-Path -LiteralPath $source -PathType Leaf)) {
        $buildSource = Join-Path $Directory 'build\CREDITS.html'
        if (Test-Path -LiteralPath $buildSource -PathType Leaf) { return $buildSource }
    }
    $source
}

function Get-CefRuntimePayload([string]$Directory, [switch]$Installed) {
    foreach ($relativePath in Get-CefRuntimePaths) {
        $source = if ($Installed) { Join-Path $Directory $relativePath } else { Get-DesktopPayloadSource $Directory $relativePath }
        if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
            throw "CEF distribution is missing $relativePath in $Directory."
        }
        $bytes = (Get-Item -LiteralPath $source).Length
        if ($bytes -eq 0) { throw "CEF distribution file is empty: $source" }
        [pscustomobject]@{
            path = $relativePath
            bytes = $bytes
            sha256 = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()
        }
    }
}

function Assert-DesktopArchivePayload([string]$Archive, [object[]]$Payload, [string]$Prefix = '') {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead($Archive)
    try {
        $entries = @{}
        foreach ($entry in $zip.Entries) {
            $entries.Add($entry.FullName.Replace('\', '/'), $entry)
        }
        foreach ($file in $Payload) {
            $name = $Prefix + $file.path
            $entry = $entries[$name]
            if (-not $entry -or $entry.Length -ne $file.bytes) {
                throw "Package $Archive has a missing or incomplete member: $name"
            }
            $stream = $entry.Open()
            try {
                $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash
            } finally {
                $stream.Dispose()
            }
            if ($actual -ne $file.sha256) { throw "Package $Archive contains different bytes for $name." }
        }
    } finally {
        $zip.Dispose()
    }
}
