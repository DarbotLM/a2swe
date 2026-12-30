---
title: a2swe
description: Evidence-bound SWE agent research and eight-format explainer generation with a core-managed 1080p video path.
---

## Overview

a2swe is a research and development toolkit for building domain SWE agents and
generating evidence-bound status updates, briefings, and explainer packages for a
named agent and its project, company, market, licenses, consumption, trends,
codebase, brand, health, perception, or leadership.

Configuring output storage does not authorize distribution. Operators remain
responsible for sharing decisions, redistribution checks, and usage rights.

The current code centers on a local Node/TypeScript core in `packages/core/src`.
It validates contracts, assembles release packages, generates a core-managed 1080p
Remotion project, and verifies the resulting output set.

## Native desktop workspace

The Tauri application in `apps/desktop/` provides a main workspace and floating
agent widget. Its Rust host shares one local Copilot SDK bridge between windows;
the a2swe MCP server exposes core tools and source-linked workspace context.
Start with one prompt and select **Generate**. By default, a2swe creates the
domain SWE agent and all eight presentation formats, including narrated video.
Expand **Pro mode** only to customize sources, the brand site, library context,
voice, speed, formats, naming, or guided tool approvals. Resolved defaults are
persisted in the project's generation specification.
New projects can also generate Character Story and Hybrid editions in parallel
with Classic. The independent Avatar workflow accepts an authored film job.
See [Avatar and Bob production workflows](docs/content/pipeline/narrative-production.md)
for the project schemas, CLI commands and output locations.
Executive decision-makers are the default audience: lead with the decision,
why it matters, supported impact, risks, and next actions. Pro mode can override
the audience. Customer and market research must distinguish verified sources,
referenced records and ambiguous entity matches.
See the [desktop guide](docs/content/platform/desktop.md) for runtime requirements,
permissions, and the distinction between draft intake and verified domain context.

In **Studio**, choose a rendered project video to open
[FrameGen Studio](apps/desktop/README.md#framegen-studio). Mark a frame range,
assemble clips, inspect captions, or use **Voice** to preview local narration
and analyze selected audio. **Open Remotion** opens a compiled project or
template composition. Both workflows keep the source video intact.

Original product PDFs stay in `library/assets/product_knowledgebase/`.
Source-linked text chunks and selected visual assets are indexed in
`library/assets/knowledge/catalog.json` for the native library, agent retrieval,
and documentation asset previews. No source collection is uploaded by local
extraction or browsing.

## Current capability boundary

- Build and validate `DomainPack`, `ContentIR`, `RenderSpec`, `ApprovalManifest`,
  `ReleasePlan`, `AssetInventory`, `FormatParityManifest`, and `Runbook`
- Initialize a minimal project with `project-init` or a standalone draft domain
  with `domain-init`
- Generate, import, fetch, and verify raster asset bundles
- Produce digest-verified release packages from a ready domain, matched content,
  matched render spec, and approval manifest
- Generate HTML, AdaptiveDeck, PPTX, DOCX, searchable PDF, 1080p PNG/JPEG
  overview images, and a core-managed 1080p Remotion MP4 project
- Re-run release verification, including encoded MP4 QC when the release includes
  the Remotion output
- Render multi-voice revisions into `renders/<project>-<year>-<NN>/` and measure
  every revision with audio spectrograms, loudness, video spectrograms
  (per-layer temporal frequency with flicker detection), spatial detail
  spectrograms and video-layer analysis
- Rank claims, sections and video scenes for internal and external audiences
  with a pinned local sentence model:
  - relevance to each audience's priorities
  - grounding in the cited evidence
  - decision support
  - said-versus-shown scene alignment
  - external leakage
- Align content for an audience. External content may cite only public or
  customer sources, and internal outputs carry an Internal marking in every
  format.
- Style every format and the video from one brand theme (`RenderTheme`):
  - Install it from a LayeredCards kit theme or an official brand site with
    `brand-theme`; site extraction records its evidence.
  - Generated diagram assets are rebranded with it.
- Write a VS Code workspace for each project (`<projectId>.code-workspace`) whose
  tasks run every pipeline stage

`template/` holds the shared Remotion runtime, fonts and Python lock that the
core MP4 adapter installs into each release workspace. Projects do not carry
their own copy.

## Install

For an extracted framework source archive, start with
[Source distribution setup](docs/source-distribution.md). It explains workspace
registration, relocation and the external runtime/model requirements.

For a complete Windows node, download and run the repository toolbox:

```powershell
$toolbox = Join-Path $env:TEMP 'a2swe-toolbox.ps1'
Invoke-WebRequest `
  -Uri 'https://raw.githubusercontent.com/DarbotLM/a2swe/main/scripts/toolbox.ps1' `
  -OutFile $toolbox
pwsh -NoProfile -File $toolbox -Step Node -RepoRoot 'G:\a2swe' -NoUprev
```

See [the Windows node runbook](docs/NODE_RUNBOOK.md) for the full lifecycle,
logs, resume steps, and the explicit interactive prerequisites. The direct
developer install uses Node.js 26 and the toolbox-managed Python 3.15 renderer:

```powershell
npm ci --ignore-scripts
npm run build
npm run contracts:check
npm test
.\scripts\toolbox.ps1 -Step RenderDeps
.\.a2swe\speech315\python.exe template\scripts\test_pipeline.py -v
```

Install the documentation site separately when you need it:

```powershell
npm --prefix docs ci
npm --prefix docs run build
```

## Core workflow

Create a project with a draft domain pack and evidence-tracked Runbook:

```powershell
node packages/core/src/cli.ts project-init `
  --id datadog-cowork-plugin `
  --name "Datadog Cowork Plugin" `
  --kind tool `
  --as-of 2026-09-29 `
  --out projects/datadog-cowork-plugin
```

The default `node template\scripts\new_project.cjs <new-directory> <slug>` also
calls `project-init`. Neither path copies a runtime, creates empty
`stills/` or `renders/` folders, or overwrites an existing destination.
Each project gets a `qc/index.json` evidence inventory.
Complete `canonical/domain-pack.json` by adding sources, evidence spans,
supported claims, and known gaps. Production requires `state: "ready"`.

Prepare visual assets as needed:

```powershell
node packages/core/src/cli.ts asset-generate --file asset-request.json --out asset-bundles/hero-diagram
node packages/core/src/cli.ts asset-verify --root asset-bundles/hero-diagram
```

Author these inputs next:

- `domain-pack.json`
- `content-ir.json`
- `render-spec.json`
- `approval-manifest.json`

Plan or produce the release:

```powershell
node packages/core/src/cli.ts release-plan `
  --content content-ir.json `
  --render render-spec.json `
  --approval approval-manifest.json `
  --out release-plan.json

node packages/core/src/cli.ts release-produce `
  --domain domain-pack.json `
  --content content-ir.json `
  --render render-spec.json `
  --approval approval-manifest.json `
  --assets asset-bundles `
  --out release

node packages/core/src/cli.ts release-verify --root release
```

`release/asset-inventory.json` lists selected PNG asset bundles under
`asset-inputs/` and separately generated section visuals under
`outputs/remotion/visuals/`. The parity manifest binds its digest;
`release-verify` rehashes each asset and rejects a changed inventory or output.

`release-produce` requires:

- a ready `DomainPack`
- a domain digest equal to `ContentIR.domainDigest`
- content claims whose wording and evidence exactly match supported domain claims
- an `ApprovalManifest` whose `contentDigest` and `domainDigest` match the release

## Approval manifest

`ApprovalManifest` replaced the older rights manifest model.

Each manifest contains:

- `schemaVersion`
- `manifestId`
- `domainDigest`
- `contentDigest`
- `reviewedAt`
- `selectedAssets[]`

Each selected asset contains:

- `assetId`
- `assetDigest`
- `basis`
- `reviewerId`
- `evidenceDigest`
- `status` of `pending`, `approved`, or `rejected`

Only a rejected asset blocks generation. `AssetRecord` and `LibraryEntry` no longer
carry embedded approval or rights fields.

## Changelog

### Unreleased

Set `GENAI_MEDIA_ROOT` to an accessible absolute directory to keep verified
copies of finished narration and video under `audio/a2swe/<project>` and
`video/a2swe/<project>`. FrameGen Studio and the native plugin keep project
files available for playback. A digest in each shared filename distinguishes
different renders. Unset the variable to keep project outputs local.

Wiki media uses `video/a2swe/wiki` under the shared root unless
`A2SWE_WIKI_MEDIA_ROOT` is set.

## Release outputs

`release-produce` writes these release records at the package root:

- `content-ir.json`
- `domain-pack.json`
- `render-spec.json`
- `approval-manifest.json`
- `release-plan.json`
- `parity-manifest.json`

It can also produce:

- self-contained HTML
- AdaptiveDeck JSON
- editable PPTX with native shapes, fitted text, speaker notes, and embedded images
- editable DOCX
- searchable PDF with inline images and WinAnsi text output
- 1080p PNG and JPEG overview images
- a core-managed Remotion project that synthesizes audio, renders a 1080p
  H.264/AAC MP4, and records encoded-media QC

`release-verify` checks the digests of the entire output set and reruns MP4 QC
when the package includes the Remotion output. `--skip-media-probe` skips only the
ffprobe stage for hosts without FFmpeg; digest, inventory and timeline checks still run.

Every output applies the project's brand theme:

- the header band
- the highlight rule
- the palette
- the heading and body fonts

PPTX theme colors and fonts carry the brand, so edits stay on brand. See
[Render and quality control](docs/content/pipeline/render-and-quality.md#brand-themes).

## Speech and video

In **0.9.8**, select a project and open **Studio → Video Tools** to clean a
Yumlog recording, extract clips, create a narrated demo or build a technical
explainer. [FrameGen Studio](library/integrations/framegen/README.md) uses the
checkout's renderer. Enable **Save renders to** for the selected project to
edit or review completed cuts without promoting them to a release.

For interactive voice work, FrameGen Studio uses the sibling
[`DarbotLM/gen-audio`](https://github.com/DarbotLM/gen-audio) checkout.
Set `GEN_AUDIO_HOME` if it lives elsewhere. Its
[Windows setup guide](https://github.com/DarbotLM/gen-audio/blob/main/docs/WINGEN_AUDIO.md#framegen-voice-tools-on-windows)
covers the separate model environments and local LiveKit monitor. The
[Studio guide](docs/content/platform/desktop.md#studio-and-media-review)
explains preview, export and review limits.

Paraphrase named quotations in video narration and captions. Keep the speaker
and original quote in the evidence record. If a check reports
`named_video_quote`, revise the audience-facing wording and retry the render.

### Core release renderer

The Windows renderer uses Python 3.15 in `.a2swe/speech315`. The toolbox
provisions native ONNX Runtime and builds Kokoro, Kokoro ONNX, and Misaki
from the verified source commits in `template/speech-sources.json`.
The renderer accepts Python 3.14 or later: `-PythonVersion 3.14` builds the
same forks for 3.14, and `A2SWE_PYTHON` may name any 3.14+ interpreter that
holds the toolbox-verified fork wheels.
The generated release records the speech dependencies and build provenance.

The core-managed 1080p path defaults to Kokoro ONNX when
`KOKORO_ONNX_MODEL` and `KOKORO_ONNX_VOICES` are configured. To use PyTorch Kokoro explicitly, configure `A2SWE_KOKORO_CONFIG`,
`A2SWE_KOKORO_WEIGHTS`, and the shared `KOKORO_ONNX_VOICES` bank.
The core resolves local model paths and verifies their hashes from
`library/assets/speech/models.json` unless explicitly overridden.
`ContentIR.voice.profileId` selects the same voice for either engine; optional
`speed` and `pronunciations` control speech without altering display text.

```powershell
npm run a2swe -- voice-profiles
npm run a2swe -- audio-render --root projects\datadog-cowork-plugin --engine both --voice am_michael
npm run a2swe -- qc-index --root projects\datadog-cowork-plugin
```

Matched comparisons use identical voice tensors and Misaki phonemes, with
cleanup disabled. WAVs and measured metadata go in `PROJECT/qc/audio/PROFILE/`.
The default pronunciation map says `co-work` for `Cowork`.
Shared integrations now live under `library/integrations/`; there is no root
QC directory. Old model evidence lives with its project.
QC indexes inventory hashes, not quality approvals. Existing self-contained
release packages keep their internal QC paths intact.

Narration is synthesized per paragraph, separated by blank lines. Global captions
come from actual measured narration, independent of scene count. Scene timing
uses proven transcript/scene mappings when available; otherwise visual cuts are
proportional and their provenance is explicit. Captions are burned into the video.
Spoken-form spellings such as
`H I P A A` and `O Auth` are normalized to written form in captions and documents.

The core-managed Remotion scene design uses a dark backdrop, animated glow and
grid treatment, a kinetic headline, claim cards with source labels, a progress
bar, captions, and a sources footer. The outgoing scene remains visible while
the next scene fades in over at most ten frames; only the opening and ending
fade to the backdrop.

Audio QC is part of the managed Remotion path. The generated package includes a
reusable `scripts/audio-qa.mjs` tool that decodes the rendered MP4 audio, measures
speech RMS, non-speech noise floor, speech-versus-silence SNR, high-frequency
energy above 8 kHz, spectral flatness, peak level, and source-WAV speech
boundary continuity, then writes
`qc/audio-qa.json` and `qc/audio-spectrogram.svg`. The speech producer can also
apply measured cleanup through `A2SWE_AUDIO_CLEANUP=auto|on|off`; `auto` is the
default. It high-pass filters speech segments at 35 Hz to remove DC drift and
tapers each speech boundary over at most 25 ms without changing inserted
silence. It only applies an additional low-pass filter when the measured hiss
signature crosses its threshold (`on` forces that filter; `off` disables cleanup
but not QA). The report rejects source boundary jumps above -55 dBFS and
10 ms source edge RMS above -60 dBFS. It retains both the full gap level and
an interior-gap level measured 100 ms away from speech boundaries; the interior
noise floor and speech-to-silence SNR are checked independently. The
spectrogram marks scene cuts and reports boundary measurements. These
measurements do not replace listening for perceptual quality. Audio QA
threshold overrides can only tighten the built-in limits.

The producer resamples 24 kHz speech to the 48 kHz video rate with a steep
Kaiser anti-imaging filter, so no mirrored speech energy appears above 12 kHz.
It then masters the narration to -16 LUFS integrated (ITU-R BS.1770-4) through
a smooth 4x-oversampled true-peak limiter at -1.5 dBTP and records the gain in
the narration metadata. Audio QA fails a render outside -16 ±1 LU or above
-1 dBTP.

## Visuals inside sections

Each `ContentSection` can include an optional `visual` object:

```json
{
  "kind": "mermaid",
  "source": "flowchart LR\nA-->B",
  "caption": "System data flow"
}
```

Supported `kind` values are:

- `mermaid`
- `excalidraw`
- `marp`

The release flow emits:

- editable visual source files in `outputs/remotion/visuals/`
- one settled PNG per visual in `outputs/remotion/visuals/NN-section.png`

The PNG becomes the shared diagram image embedded by HTML, AdaptiveDeck, PPTX,
DOCX, PDF, and PNG/JPEG outputs. Visual embedding therefore requires the Remotion
format to be part of the requested release.

## Autonomous workflow

The workflow is autonomous. It does not pause at human sign-off checkpoints before
TTS, pilot, or final render.

Instead, the agent records decisions and evidence in `agent/runbook.json`. Gates
use `pending`, `blocked`, and `passed` status with `evidencePath` and
`evidenceDigest`. Automated checks are measurement evidence, not human review.
Human review remains optional and external to the core state model.

Facts still require cited evidence. Unknowns must be recorded as unknowns, not
invented. Freshness for recent claims uses a trailing nine-calendar-month window.

## Revisions and media analysis

Each render round is a revision. `revision-produce` renders one full release per
voice and engine variant and promotes the first variant to `release/`.

Every new revision also retains **Editorial** and **Studio** brand compositions
of its primary original video. They preserve its picture, captions and narration,
with measured visual fingerprints and same-time technical review evidence.
Backfill archived revisions with
`npm run regen:archive -- --jobs 4 --scope primary`; use `--scope all` for two
versions of every original voice/engine video. These are reference recompositions,
so missing historical authoring packages do not cause current facts to replace
the archived content. The Video Library groups all three visual versions.

```powershell
npm run a2swe -- revision-produce --root projects\microsoft-plugin-architecture
npm run a2swe -- revisions-analyze --root projects\microsoft-plugin-architecture
npm run a2swe -- revision-promote --root projects\microsoft-plugin-architecture --id microsoft-plugin-architecture-2026-04 --voice af_heart-kokoro_onnx
```

The default variants are Michael, Heart and Bella on Kokoro ONNX plus Michael on
PyTorch Kokoro. Videos and captions go to `renders/<project>-<year>-<NN>/` with a
`revision.json` manifest. `revisions-analyze` writes `qc/analysis/report.md` with
EBU R128 loudness, true peak, pause noise floor, high-frequency energy,
spectrograms with legends, scene and freeze detection, and per-zone layer motion
for every revision. `revisions-organize` imports older renders into the same
layout.
