---
title: Video semantic evaluation
description: Source-bound transcript and OCR analysis, semantic decimation, retrieval challenges and stale-aware editorial review.
---

Local video intake accepts up to four hours within the existing 512 MiB and 120-frame limits. FFmpeg selection uses a balanced expression to avoid parser-depth failure at 120 samples, bounded decode threading, and a fifteen-minute process deadline. Yumlog independently verifies sampled image hashes and geometry; Windows OCR records visible text. Sparse frames are not continuous observation.

Run timestamped ASR with the provisioned Gen-Audio Python environment:

```powershell
G:/gen-audio/.venv/Scripts/python.exe scripts/video-transcribe.py PROJECT/intake/source/recording.mp4 --out PROJECT/intake/source/transcript.json
node packages/core/src/cli.ts video-evaluate --root PROJECT --file intake/video-context/CONTEXT_ID/context.json --source intake/source/transcript.json
```

Transcription uses cached faster-whisper `tiny.en` by default, CPU int8, VAD, word timestamps and Gen-Audio normalization. It does not download a model or label ASR as human captions. A different locally cached model can be selected with `--model`.

The evaluator validates source, transcript duration and frame hashes; combines short transcript segments; retains original ASR IDs; and adds only OCR samples whose timestamps fall inside the segment. Full OCR and transcript text remain distinct. Embeddings use the existing hash-pinned local sentence model. The embedding input includes at most 600 characters of visible text and is bounded by the registered model's token limit.

Selection combines temporal anchors, semantic diversity, observed-topic coverage and transcription uncertainty. It retains every original segment in the report and marks the selected subset. Tags are versioned lexical observations with separate transcript/OCR provenance, not verified capability claims. Metrics include reduction, tag coverage, temporal coverage, maximum selection gap and uncertainty count.

Optional `evaluation/challenges.json` contains a source SHA256, annotation basis and cases with `id`, `query`, `expectedWindowSeconds` and `answerability`. Retrieval fuses BM25 and sentence-embedding ranks and reports recall@3. Reference windows must be explicitly sourced. A small project-specific challenge score is not independently reviewed semantic accuracy.

The native review card offers topic filters, selected/all segments, visible-text and transcript channels, nearest-frame navigation and evaluation gates. Editorial notes may cite one segment and bind to the evaluation hash. Every saved revision is retained. Changes to the recording, transcript, sampled frame, manifest or evaluation invalidate the relevant current view/review instead of retaining a stale pass.

Local recording citations use `urn:sha256:<source hash>`. They must match the source hash and remain internal; HTTPS sources retain their existing rules. Native output honors the canonical theme for card images, video, PDF page images, HTML and PowerPoint. DOCX retains a printable page background; content and evidence stay editable.

Speech WER and semantic truth remain pending without independently reviewed references. Human approval, product availability and permission to reuse people or footage are never inferred from automatic checks.
