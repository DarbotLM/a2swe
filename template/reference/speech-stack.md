---
title: Speech stack integration
description: Repository speech-stack rules for the shared Python 3.15 environment, locked Kokoro forks, and core-managed audio generation.
---

## Runtime baseline

The Windows renderer uses Python 3.15 in `.a2swe/speech315`. The toolbox
provisions native ONNX Runtime and builds Kokoro, Kokoro ONNX, and Misaki
from the verified source commits in `template/speech-sources.json`. Python 3.14 or later is accepted.
The generated release records the speech dependencies and build provenance.

## Install

```powershell
.\scripts\toolbox.ps1 -Step RenderDeps
```

The toolbox uses a dedicated renderer environment. It retains the built wheels
and records their hashes for verification during rendering. On a fresh
machine, pass the normalized exporter output with `-KokoroOnnxModel`. The
toolbox checks the export against the model registry before installing it.

## Engine selection

The core-managed 1080p release path reads `A2SWE_TTS_ENGINE` or `TTS_ENGINE`.
Supported values are:

- `auto`
- `kokoro`
- `kokoro_onnx`

`auto` uses Kokoro ONNX and requires `KOKORO_ONNX_MODEL` and
`KOKORO_ONNX_VOICES`. Explicit `kokoro` uses `A2SWE_KOKORO_CONFIG`,
`A2SWE_KOKORO_WEIGHTS`, and the same `KOKORO_ONNX_VOICES` bank.

Select the voice with `ContentIR.voice.profileId`, optional `speed`, and optional
`pronunciations`. Profiles live in `library/assets/speech/voice-profiles.json`.
Both engines use the same selected voice tensor and Misaki phoneme chunks.
`Cowork` is spoken as `co-work`; display text and captions remain unchanged.
Old backend-specific voice/language/speed environment overrides now fail with a
migration message rather than silently changing a digest-bound voice profile.
`A2SWE_PYTHON` still selects an absolute interpreter; otherwise the core uses
the toolbox-managed renderer on Windows.

```powershell
npm run a2swe -- voice-profiles
npm run a2swe -- audio-render --root projects\datadog-cowork-plugin --engine both --voice am_michael
```

The comparison is written to `PROJECT/qc/audio/PROFILE/`: two WAVs, per-engine
metadata, and `comparison.json`. The command uses the same speech producer as
the MP4 renderer, disables cleanup filters, and checks that both engines used
identical voice tensors and phonemes. Independent stochastic excitation means
sample-for-sample waveform equality is not expected.

## Verified model paths

When ONNX paths are not already configured, the generated Remotion project can
hydrate them from `library/assets/speech/models.json`. The registry records
local native/ONNX models and the shared voice bank as home-relative (`~/...`)
paths with SHA-256 hashes.
Explicit model-path environment variables override the local registry.

The ONNX model must be freshly exported with the corrected real-valued STFT
lowering from the sibling `kokoro-onnx` exporter and corrected `kokoro` source.
Installing a newer runtime wheel does not change the transform inside existing
model bytes. The lowering preserves Fourier weights, Hann window alignment,
reflection padding and overlap normalization; no cleanup filter is required to
correct its reconstruction.

When replacing a registry model, regenerate associated project audio evidence
and update its SHA-256. The core rejects registry model bytes that do not match.
The export receipt lives beside the registry in `onnx-export.json`; it is not
project QC. Historical model comparisons remain under their project's
`qc/models/` and are labeled uncontrolled. Existing videos must be rebuilt to contain newly synthesized
audio.

## Segmentation and captions

Narration is synthesized per blank-line-separated paragraph. The generated project
stores those paragraphs as speech segments and measures each segment duration.

Measured speech drives global subtitle cues for every paragraph. When transcript
text proves a scene mapping, the producer records scene IDs for timed cuts.
Otherwise cuts are proportional and labeled as lacking semantic alignment.
Captions are never disabled merely because paragraph and scene counts differ.

Cached narration is reused only when its engine, models, voice bank, profile,
pronunciations, producer, lockfile and cleanup policy match current inputs.

Captions and document text normalize spoken-form spellings such as `H I P A A`
and `O Auth` to `HIPAA` and `OAuth`.

## Validation

Use these checks after speech-stack changes:

```powershell
.\.a2swe\speech315\python.exe template\scripts\test_pipeline.py -v
npm --prefix template run typecheck
npm --prefix template run build
```

`template/scripts/verify_models.py --project PROJECT --voice PROFILE` delegates
to core `audio-render`; it no longer implements a second speech comparison path.
Use `a2swe qc-index --root PROJECT` to refresh the project's evidence inventory.
Its hashes inventory files; they are not a claim that every old file passed QC.
Self-contained release packages retain their internal QC files and are linked
from the project index rather than having digest-bound paths broken by a move.

## Legacy note

The older template path still contains `tts_build.py` and its broader engine support.
The repository's managed 1080p release path is the generated Remotion project from
the core CLI.

## VibeVoice narrative provider

In the desktop project form, open Pro mode and choose the narrative speech provider.
Character Story and Avatar jobs can also set `speech.provider` to
`vibevoice-realtime`. Add a role-voice entry with a `vibevoiceVoiceId` for
each character. The value is a stock preset from the local DLM Speech worker,
such as `en-Carter_man`. Set `A2SWE_GEN_AUDIO_PYTHON` to the absolute path
of the Python interpreter with Gen-Audio installed. In that environment,
configure `GEN_AUDIO_DLM_SPEECH_URL` with a loopback address and set
`GEN_AUDIO_DLM_SPEECH_TOKEN` if the worker requires authentication.

The narrative renderer sends utterance text on standard input, verifies the
WAV digest from Gen-Audio, and measures timing from the generated samples.
The classic Remotion path continues to use the Kokoro model registry and
phoneme timing artifacts.

For a mixed cast, set `speech.provider` to `gen-audio` and supply
`genAudioEngine` and `genAudioVoiceId` for each character. Each engine
uses its own voice preset and emits an utterance WAV with a verified digest.
The narrative mixer aligns the measured utterance lengths and converts the
takes to its common sample rate before encoding.
