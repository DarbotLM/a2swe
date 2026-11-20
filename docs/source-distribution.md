# a2swe framework source distribution

This archive contains the desktop/core/CLI source, narrative schemas, shared
templates and fonts, dependency lockfiles, toolbox and tests. It starts with an
empty `projects/` directory. Customer projects, source attachments, credentials,
generated movies, dependency caches and local logs are excluded. See
`SOURCE_MANIFEST.json` for the file inventory and SHA-256 hashes.

The Windows installer contains the native shell and frontend. The shell launches
the Node backend from a registered source workspace. Node, npm dependencies, the
Python environment, trained model files, FFmpeg and browser runtimes are separate
dependencies; they are not embedded in the installer or source archive.

## Prepare another Windows machine

Extract the archive to a permanent writable directory, for example
`D:\Tools\a2swe`. Run the commands from its `a2swe` folder using PowerShell 7.2
or newer. Keep the extracted source after installing the desktop app.

| Dependency | Use and provisioning |
| --- | --- |
| Node 26.0+ within major version 26 | Core, SDK bridge, tests and rendering orchestration. Toolbox installs a verified official Node archive when needed. |
| Public npm registry | Install locked root, desktop, integration and optional docs packages. The integration `.npmrc` pins the public `@microsoft` scope to `https://registry.npmjs.org/`. |
| Copilot SDK/account | The integration pins public `@microsoft/copilot-sdk` 2.0.1 and its bundled compatible runtime. Account sign-in is separate from package installation. |
| Git and GitHub CLI | Toolbox retrieves the pinned Kokoro/Misaki fork commits in `template/speech-sources.json`. Provide GitHub access to those repositories. |
| Python 3.15 renderer | Toolbox provisions `.a2swe/speech315`, CPU ONNX Runtime, speech forks, Torch, NumPy/SciPy, SoundFile, Pillow, PyMuPDF and spaCy. |
| Speech/semantic model files | External hash-verified assets from the speech and semantic registries. The normalized ONNX export must be supplied explicitly to toolbox. |
| FFmpeg and ffprobe | Encoding, mixing, probing and media QC. Toolbox installs them when missing. |
| Chromium/headless shell | Remotion rendering. Provision the browser explicitly or allow the declared render tooling to fetch its browser on first use. |
| Rust/MSVC/Windows SDK/WebView2 | Native source builds and packaging. Toolbox checks these dependencies. Signing uses your existing certificate, supplied separately. |
| Word and PowerPoint | Required for native Office proof/preview gates when requested. Core file generation itself authors editable DOCX/PPTX without these applications. |

The checked normalized ONNX export is 325,508,191 bytes (about 310 MiB), with
SHA-256 `38d9b475042451924cfc9313cdf1e996da27228ab51ffa96a69e7ac7c6942bfa`.
The voice bank, PyTorch checkpoint, semantic model and Python packages need
additional storage. Toolbox checks the registry hashes; a different ONNX export
does not satisfy the pinned model requirement.

```powershell
# Full toolbox run: declared dependency downloads, gates, native build,
# package, install, workspace registration, launch and verification.
$env:npm_config_registry = 'https://registry.npmjs.org/'
pwsh -File .\scripts\toolbox.ps1 -NoUprev -SkipDocs `
  -KokoroOnnxModel 'D:\Models\kokoro-v1.0.onnx'
```

Review the toolbox help before choosing partial steps. `-Step Deps
-SkipRenderDeps` prepares native build prerequisites without provisioning the
speech stack. It does not make narration/model-dependent gates pass. The toolbox
does not provide a replacement for the normalized ONNX export or your account
credentials.

For a source-only Node setup, install the locked packages using the public
registry. Keep both the desktop and integration `.npmrc` files: they preserve
the official integrity-pinned lockfile tarball URLs when your global npm
configuration uses a different registry.

```powershell
npm ci --ignore-scripts --registry=https://registry.npmjs.org/
npm --prefix library/integrations/copilot ci --ignore-scripts `
  --registry=https://registry.npmjs.org/ `
  '--@microsoft:registry=https://registry.npmjs.org/'
```

## Workspace discovery and relocation

Toolbox `Install` records the verified workspace and supported Node executable in
`%LOCALAPPDATA%\a2swe\workspace.json`. This lets Start-menu launches locate the
source independently of the directory used to build the installer.

After moving or extracting the source, re-register it without downloads, app
restart or reinstallation:

```powershell
pwsh -File .\scripts\toolbox.ps1 -Step Workspace
```

Discovery checks the canonical framework structure. It uses an explicit
`A2SWE_WORKSPACE` first, then valid saved desktop settings, the toolbox
registration and verified ancestors of the working/executable directory. Release
builds do not fall back to an embedded developer checkout path. Valid saved
settings intentionally keep their priority over registration; change Workspace
settings or set the process environment to select a different valid checkout.

```powershell
$env:A2SWE_WORKSPACE = 'D:\Tools\a2swe'
$env:A2SWE_NODE = 'C:\Path\To\Node24\node.exe'
```

## Verify the runtime and source

```powershell
node scripts/check-runtime.mjs --models
npm run contracts:check
npm run typecheck
node --test tests/core/narrative-cli.test.ts `
  tests/core/narrative-audience.test.ts tests/core/narrative-desktop.test.ts `
  tests/core/workspace-discovery.test.ts tests/core/media-review-inventory.test.ts
node library/integrations/copilot/desktop.ts --doctor
```

`check-runtime` performs actual imports, executable probes and optional streamed
model-hash checks. It does not install packages, download models, authenticate or
run inference. Read each result; a timeout or missing module is a failed check.
The bridge doctor separately reports connection/authentication readiness.

## Produce and review the three treatments

New desktop projects default to **Include character story + hybrid**. New
`project-init` specifications also default to all variants. Historical requests
without `narrativeVariants` remain Classic-only. Turning the toggle off schedules
no Character or Hybrid branch.

Author the normal ready DomainPack, ContentIR, RenderSpec and ApprovalManifest
and produce the ordinary Classic release using the main README workflow. Then:

```powershell
node packages/core/src/cli.ts variant-produce --root projects/example --dry-run
node packages/core/src/cli.ts variant-produce --root projects/example
node packages/core/src/cli.ts variants-verify --root projects/example
```

`--narrative-variants classic` selects the existing Classic path. `--variant
classic|character|hybrid` selectively rerenders a branch while retaining the
persisted three-variant contract. Enabled sets contain three treatments across
eight primary formats. Failures remain partial and preserve Classic.

Open **Narrative review** in the workspace or Library for synchronized playback,
captions, contact sheets, claim/source inspection and independent variant/scene
decisions. Generation leaves editorial review open; a verified render is not an
approval. Approved promotion is a separate local action. Audience overlays remain
separate from canonical facts and invalidate derived story caches when changed.

The review screen's **Generate three treatments** action explicitly opts a
historical project into one all-variant run without changing its saved defaults.
Partial sets expose all-incomplete and branch-specific retries. Refresh follows
the selected project's progress; existing outputs stay available while rendering.

Azure Speech is optional. It requires explicit text-only consent, stock role
voices, region, an environment-secret reference, configured pricing and a cost
budget. Authentic demos require source hashes, frame bounds and evidence links;
without supplied footage the new treatments use disclosed illustrations.

The source archive carries the repository notices. Account access, third-party
model/media files and signing certificates remain separately provisioned inputs.
The core regression suite generates its synthetic episode media in temporary
directories. Its small producer/composition source fixtures live under
`tests/fixtures`; no archived user project is required for those checks.
