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

The Windows renderer uses Python 3.15 in `.a2swe/speech315`. The toolbox
provisions native ONNX Runtime and builds Kokoro, Kokoro ONNX, and Misaki
from the verified source commits in `template/speech-sources.json`.
The renderer accepts Python 3.14 or later: `-PythonVersion 3.14` builds the
same forks for 3.14, and `A2SWE_PYTHON` may name any 3.14+ interpreter that
holds the toolbox-verified fork wheels.
The generated release records the speech dependencies and build provenance.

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
