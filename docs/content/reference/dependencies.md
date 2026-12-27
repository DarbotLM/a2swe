---
title: Dependencies
description: Runtime, package, model, and media-tool dependencies for the current a2swe core and retained template path.
---

## JavaScript runtime

The template package pins:

- Remotion 4.0.545
- `@remotion/cli` 4.0.545
- React 19.3.1
- React DOM 19.3.1
- TypeScript 7.0.2
- Mermaid 12.3.0
- `@excalidraw/excalidraw` 0.18.1
- `@marp-team/marp-core` 5.0.2

The core MP4 adapter reads these exact pins from `template/package.json` when
authoring new packages. Archived releases retain their original manifests and
digests. The desktop and documentation compilers also use TypeScript 7.0.2.

## Upgrade verification

The [2026-11-20 branch and dependency audit](https://github.com/DarbotLM/a2swe/blob/main/docs/audit/branch-consolidation-2026-11-20.json)
records the oldest-first branch reconciliation, customer-history coverage,
registry evidence, validation results, and remaining upstream dependency alerts.
Stable versions are selected explicitly; an npm `latest` tag can point at an
alpha release.

Two compatibility constraints remain intentional:

- Canvas stays at `@napi-rs/canvas` 1.0.9. Version 1.1.1 changed the shipped font's
  measured caption width from 348.22 to 386.39 pixels and failed the geometry
  regression test. Requalify the caption layout before advancing this pin.
- Docusaurus 3.10.2 requires `@mermaid-js/layout-elk` 0.1.x; 1.0.2 fails its peer
  dependency contract. Documentation uses an explicit TypeScript configuration
  because the upstream config still declares the removed `baseUrl` option.

The native webview package versions and SHA-512 integrities must match the
desktop lockfile. `native-packaging.test.ts` checks this without downloading
packages; the standalone build verifies each downloaded archive before execution.

## Python runtime

The Windows renderer uses CPython 3.15.2 through 3.15.x in
`.a2swe/speech315`. Run `scripts/toolbox.ps1 -Step RenderDeps` to install the
Windows x64 packages pinned in `template/requirements.lock.txt`. The lock
contains SHA-256 hashes for every package, including the native ONNX Runtime,
spaCy and Thinc wheels. `A2SWE_PYTHON` can select another absolute interpreter
path with the same Python version and verified wheels.

The renderer retains release wheels in its environment and checks the Kokoro,
Kokoro ONNX and Misaki wheel hashes and source references against
`template/speech-sources.json`. To download the private DarbotLM/Kokoro and
DarbotLM/Misaki release assets, sign in to GitHub CLI with an account that has
read access to both repositories. An existing copy of the exact published
wheel in `verified-wheels` also satisfies the installer after hash verification.

## System dependencies

FFmpeg and ffprobe are required for the managed MP4 render and QC path.

## Model dependencies

The managed 1080p path requires local model files through either:

- `KOKORO_ONNX_MODEL` and `KOKORO_ONNX_VOICES`
- or `A2SWE_KOKORO_CONFIG`, `A2SWE_KOKORO_WEIGHTS`, and
  the same `KOKORO_ONNX_VOICES` bank

Both use locked Kokoro/Misaki phonemization so voice comparisons do not compare
different text front ends. The shared registry is
`library/assets/speech/models.json`; voice profiles are in
`library/assets/speech/voice-profiles.json`.

Audience alignment uses the sentence-embedding model pinned in
`library/assets/semantic/models.json`:
`sentence-transformers/all-MiniLM-L6-v2` (Apache-2.0) as ONNX, run with
`onnxruntime` and `tokenizers` from the repository `.venv`. Install it once with
`semantic-model --install`; every run verifies the file digests and uses no
network.

## Legacy note

The older template workflow remains available, but it is separate from the managed
core release path.
