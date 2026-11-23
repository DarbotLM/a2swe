---
title: Shared media presets
description: Shared duration, frame-rate, resolution, audio, video, caption, pipeline, agent voice and review presets across a2swe, Gen-Audio and Yumlog.
---

The versioned catalog is `library/media-presets.json` (schema 1.1). `npm run contracts:check` validates every value and cross reference in it (`validateMediaPresetCatalog` in `packages/core/src/media-presets.ts`). Yumlog embeds a copy as `config/media-presets.json`; Gen-Audio keeps the agent voice blends that `agentPresets` mirrors.

Durations: **5s, 15s, 30s, 1m, 2m, 3m, 5m, 10m, 15m, 30m, 45m, 60m, 90m, 120m**. The first two are labeled “5 second clip” and “15 second statement”.

Frame rates: **23.976, 24, 25, 29.97, 30, 50, 59.94, 60, 120**. Fractional rates use exact rational values: 24000/1001, 30000/1001 and 60000/1001.

Resolutions: **480p, 720p, 1080p, 1440p, 2160p**, portrait 720×1280 and 1080×1920, and square 1080×1080. Exports fit and pad; they do not silently crop.

Audio targets: 16 kHz mono, 24 kHz mono, 44.1 kHz stereo, 48 kHz stereo and 96 kHz stereo. These describe delivery samples, not the native inference rate of a speech model.

## Profiles, pipelines, agents and review workflows

| Category | Presets | Consumed by |
| --- | --- | --- |
| `audioProfiles` | narration (−16 LUFS, −2 dBTP, AAC 192k), narration-master (PCM WAV), podcast (−16 LUFS, −1 dBTP, MP3 128k at 44.1 kHz), voice-memo (−19 LUFS mono, Opus 32k at 24 kHz), music-bed (−26 LUFS, −3 dBTP) | Native generate run (aac profiles: loudnorm, sample rate, channels, codec), `media-plan`, `export-media-preset.ps1 -AudioProfile`, `media-review` loudness and true-peak checks |
| `videoProfiles` | hevc-master (libx265 CRF 20, 16 Mb/s cap, default), hevc-web (CRF 24, 8 Mb/s), h264-compat (libx264 High CRF 20, 12 Mb/s), h264-social (CRF 23, 6 Mb/s) | Native generate run encoder arguments (FFprobe acceptance checks codec, geometry and rate), `media-plan`, `export-media-preset.ps1 -VideoProfile` |
| `captionStyles` | clean-bottom (42 chars × 2), accessible-boxed (37 × 2, boxed), social-bold (32 × 2) | Native generate run burned-in captions and caption chunking, libass `force_style` in `media-plan` and `export-media-preset.ps1 -CaptionFile`; line limits in `media-review --captions`. Sizes are relative to a 1080-pixel short side, so portrait captions match landscape |
| `pipelinePresets` | narrated-explainer (default), compat-explainer, social-short, agent-roundtable, podcast-episode, voice-memo | New project form sends `mediaPipeline` in the generation request; the native worker renders, mixes, encodes and captions with it and ends with its review; `media-plan --pipeline`, `media-review --pipeline` |
| `agentPresets` | 6 fleet-node blends from Gen-Audio `voices/agents`, each rendered by an a2swe agent | Validated against `voice-profiles.json` (blend, speed, engine) and against Gen-Audio by `sync-media-presets.ps1`; the New project agent picker sends `agentName`. Gen-Audio-only persona blends are not listed |
| `reviewWorkflows` | standard-narration, short-form, multi-agent, podcast-dialogue, voice-memo, release-gate | `media-review` and the native run's final stage: ASR WER (faster-whisper `asrModel`), sample peak, clipped samples, leading/internal/trailing silence, loudness, duration fit, blend and median-F0 voice distinctness, caption layout |

Stages always run in the order script, voice, render, mix, encode, review; audio-only pipelines have no render stage and no video profile, and the native worker rejects them. A review check whose metric was not measured or supplied is reported as `not_measured` and fails the workflow. `media-review` measures duration, peak, clipping, EBU R128 loudness and silence with FFmpeg, estimates each agent's median F0 from per-agent audio, and computes WER against `--reference`: with no `--transcript` it transcribes the file itself through `scripts/video-transcribe.py` (faster-whisper, local model files only, float32 decode) using the workflow's `asrModel` and the Python in `--asr-python` or `A2SWE_ASR_PYTHON`, which must import `faster_whisper` and `gen_audio`.

A native generate run resolves the request's `mediaPipeline` (or the catalog default) and fails unless its final `media-review.json` passes. The run host therefore needs Node with the repository's `node_modules` (or `A2SWE_NODE`), FFmpeg, and an ASR Python with the model cached. Scene frames are drawn at 1920×1080 and fit and padded into other geometries such as portrait. The native worker narrates with the project's single `voice.profileId`; a pipeline's multi-agent lineup is applied by multi-voice producers and checked by `media-review --agent-audio`, not by the native worker. agent-roundtable uses devbox4-poweragent, darbotlm and darbot-devbox2 because their measured Kokoro median F0s (about 94, 136 and 165 Hz) clear its 25 Hz separation limit; darbotlabs and devbox3-agentworkshop-hub sit within 25 Hz of darbot-devbox2.

```powershell
node packages/core/src/cli.ts media-presets
node packages/core/src/cli.ts media-presets --category reviewWorkflow
node packages/core/src/cli.ts media-plan --pipeline agent-roundtable --duration 2m
node packages/core/src/cli.ts media-review --file clip.mp4 --pipeline agent-roundtable --duration 1m --reference script.txt --asr-python G:/gen-audio/.venv/Scripts/python.exe --agent-audio devbox4-poweragent=a.wav --agent-audio darbotlm=b.wav --agent-audio darbot-devbox2=c.wav
node packages/core/src/cli.ts media-plan --duration 2m --frame-rate 29.97 --resolution 720p
pwsh scripts/export-media-preset.ps1 -InputFile movie.mp4 -OutputFile clip.mp4 -Duration 5s -FrameRate 29.97 -Resolution 720p
pwsh scripts/export-media-preset.ps1 -InputFile movie.mp4 -OutputFile short.mp4 -Duration 30s -Resolution portrait-1080p -VideoProfile h264-social -AudioProfile narration -CaptionFile captions.srt -CaptionStyle social-bold
pwsh scripts/sync-media-presets.ps1 -GenAudioRoot G:/gen-audio -YumlogRoot G:/Yumlog
```

The exporter requires a new MP4 destination and enough source duration. It writes a receipt containing source/output hashes, exact target settings, actual FFprobe measurements and a full-decode result. `-PlanOnly` resolves and validates without encoding. Generate runs do not need it; export is an explicit re-cut of an existing movie; speech synthesis never silently stretches, truncates or pads speech to meet a target.

| Adapter | Applied settings | Boundary |
| --- | --- | --- |
| a2swe project form | All 14 duration targets; custom 5–7200 seconds | Targets do not guarantee measured speech length |
| a2swe native worker | Pipeline resolution, frame rate (including rational), video profile, aac audio profile, caption style and review workflow | Scene art is 16:9 and padded into other aspect ratios; audio-only pipelines are rejected |
| a2swe project form pipeline and agent pickers | Pipeline (`mediaPipeline`), duration target and lead agent preset (`agentName`) | Encode and review run inside the generate run |
| Gen-Audio | Agent voice blends mirrored by `agentPresets` | Gen-Audio does not read this catalog; `sync-media-presets.ps1` checks the blends match |
| Yumlog native CLI | `--duration-preset`, integer `--frame-rate-preset` | Captures monitor geometry; fractional delivery rates use export |
| Shared exporter | All catalog durations/rates/resolutions/audio targets, video profiles (HEVC default), aac audio profiles, caption styles | Source must contain the requested time window |

Yumlog exposes `pwsh launchers/media-presets.ps1 -Duration 120m -FrameRate 29.97` and carries its own copy of the export script. The sync command checks by default: it verifies every agent preset against Gen-Audio's blends and, with `-YumlogRoot`, that Yumlog's catalog copy is identical; `-Write` explicitly updates the Yumlog copy.

Long-duration configurations are supported as targets; the Ignite acceptance run does not certify every two-hour, 4K/120 combination on every machine.
