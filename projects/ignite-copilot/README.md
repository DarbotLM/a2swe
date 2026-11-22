# Ignite_copilot

Open [the review hub](review/index.html) for the themed native briefing, editable documents, Gen-Audio narration, semantic moments, and evaluation evidence.

The project is internal and local. Its supplied 62-minute recording stays in ignored `intake/source/`; no meeting footage or speaker voice is reused in generated output. The source is cited by SHA256 URN rather than an invented public URL.

## Implemented

- Local Gen-Audio/faster-whisper ASR: 733 timestamped source segments, including word timing and uncertainty indicators.
- Yumlog receipts and Windows OCR for 120 sampled frames.
- 89 retained semantic segments, 36 selected moments, observed-topic tags with transcript/OCR provenance, and timestamp-linked frame navigation.
- Pinned local sentence embeddings, BM25 retrieval, temporal/diversity selection, stale-evidence rejection and digest-bound review history.
- Six project-specific retrieval challenges, all hit within the top three results after transcript/OCR fusion. These are Codex-authored reference windows, not independently reviewed gold labels.
- Themed native PPTX, DOCX, PDF, HTML, AdaptiveDeck, PNG, JPEG and MP4. Native video/PDF/card/HTML/PPTX colors honor the canonical AgentCard theme. DOCX keeps a printable background.
- A separate real Alice/Frank Gen-Audio briefing, with model/input hashes and measured duration drift.
- Shared duration, frame-rate, resolution and audio presets across a2swe, Gen-Audio and Yumlog. A real 5-second/720p/29.97 export passed all media checks.

## Current outputs

The current native package is `qc/native-production/1f1574fd4527d02d19d2/`. The earlier `d95e8175becb97fb4469` package is retained as a superseded light-theme candidate. Neither package is a promoted core release.

`review/agentcard.json` binds the output links and evaluation digest. `agent/runbook.json` tracks real artifact hashes. `qc/canonical-validation.json` records independent full core-schema validation; the native worker's own `fullSchemaValidation:false` declaration remains accurate.

## Reproduce

From the a2swe repository root:

```powershell
node packages/core/src/cli.ts video-evaluate --root projects/ignite-copilot --file intake/video-context/77421c81618785f1fd67c27f3c362be2d43c35a1d0d4f08279c15b3f58536075/context.json --source intake/source/transcript.json
node packages/core/src/cli.ts runbook-verify --root projects/ignite-copilot
apps/native/A2swe.Production/bin/Release/net10.0-windows/win-x64/A2swe.Production.exe --workspace G:/a2swe --project ignite-copilot
```

Rebuilding evidence changes its hashes: refresh the review card and runbook rather than treating older references as current. The native app's project Library exposes current video research and native outputs. Shared presets and export usage are documented in `docs/content/pipeline/media-presets.md`; the evaluation method is in `docs/content/pipeline/video-evaluation.md`.

## Review boundaries

The transcription uses the cached tiny.en model and contains recognition errors. Twenty-three semantic segments carry machine uncertainty flags, but unflagged text is not guaranteed correct. Speech WER and editorial truth remain pending without independent references. Source slide labels such as preview are observations in the supplied recording, not independently verified availability claims. Review the original timestamps before relying on a product-specific detail.
