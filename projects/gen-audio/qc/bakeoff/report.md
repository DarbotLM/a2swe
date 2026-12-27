# Domain bakeoff

Decision: **eligible_candidates_available**. Recommended revision: **gen-audio-2026-03**.

The first original by archived revision sequence is always rejected and retained. Every selected pair, including the original, must differ in all four dimensions. Intent labels do not substitute for measured differences. Missing evidence fails closed. Scores are evidence checks, not human editorial approval.

Evidence digest: `5126dd9ee1cdc9001cdc24bd183aa2d3ca5dbbce53c8f650a90804bf6483e2a0`. Rubric: `a2swe-domain-bakeoff-1`.

## Rubric

Each of context, story, agent receipts, output integrity and media quality carries 20 points. Every evidence check and all four pairwise diversity dimensions must pass; score cannot override a gate.

Transcript: >=60 words, >=24 unique words, pairwise trigram Jaccard <=0.65. Perspective: substantive declared lens plus a different actual story. Energy: >=8% words-per-minute change plus >=0.75 dB speech RMS, 0.5 LU dynamics, 0.04 activity, or 120 Hz centroid change. Visuals: nonempty disjoint source and rendered authored-asset hashes; shared logos do not count.

| Revision | Eligible | Context | Story | Agent | Output | Media | Total | WPM | Speech WPM |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| gen-audio-2026-01 | false | 20 | 20 | 20 | 20 | 20 | 100 | 153.8 | 179.5 |
| gen-audio-2026-03 | true | 20 | 20 | 20 | 20 | 20 | 100 | 106.5 | 125.6 |
| gen-audio-2026-04 | true | 20 | 20 | 20 | 20 | 20 | 100 | 212.9 | 252.2 |

## Pairwise adversarial checks

| Pair | Transcript | Perspective | Energy | Authored visuals |
| --- | --- | --- | --- | --- |
| gen-audio-2026-01 / gen-audio-2026-03 | true | true | true | true |
| gen-audio-2026-01 / gen-audio-2026-04 | true | true | true | true |
| gen-audio-2026-03 / gen-audio-2026-04 | true | true | true | true |

## gen-audio-2026-01

Perspective: Rejected integration-boundary baseline: a measured top-down technical leadership briefing tracing the Python pipeline, per-node service model, digest-bound assets, and named production gate.. Pace intent: Measured host pace at 1.0 speed with Anton; establishes the original baseline. (annotation only).

Context notes: unannotated. Agent notes: unannotated (annotations only).

- Rejected: original_rejected: first original retained for comparison; never eligible
- PASS story/treatment_declared: A substantive perspective annotation is required; labels alone cannot establish story differences.
- PASS output/archived_video_digest: Archived original MP4 bytes must match revision digest and byte size.
- PASS context/domain_grounding: Packaged ready domain, actual evidence IDs and source receipts must bind to this content.
- PASS context/source_dates_and_citations: Source retrievals cannot postdate domain as-of; citations must identify packaged evidence. Undated pages remain explicitly undated.
- PASS context/source_receipt_integrity: 7 local source captures hashed against DomainPack contentHash.
- PASS story/substantive_transcript: 233 words; 180 unique words. Minimum 60/24.
- PASS story/decision_and_structure: Require a specific decision and at least three supported sections with narration notes.
- PASS agent/digest_chain: Archived content/domain/render/approval/inventory/plan/parity and selected video release receipts must agree.
- PASS output/package_output_receipts: Every archived output is hashed against parity; packaged and archived MP4 must be identical.
- PASS output/requested_formats: Requested formats html, adaptiveDeck, pptx, docx, pdf, png, jpeg, remotion must exist in the archived parity receipts.
- PASS agent/authored_visual_receipts: Non-logo authored visual source bytes and actual rendered assets must exist and bind to the packaged story; IDs are ignored for diversity.
- PASS agent/speech_receipts: Actual narration WAV, transcript/profile and local model/fork provenance must bind to this treatment.
- PASS media/media_streams: Decoded media must contain 1080p video and 48kHz stereo audio.
- PASS media/media_quality: No media error findings or clipping; true peak <= -1 dBTP and loudness -16 +/-4 LUFS. Warnings retained for review.
- PASS media/measured_energy_and_pace: Pace is words per decoded minute; speech pace/dynamics/activity/spectrum are measured, not inferred from voice IDs or intent labels.

Actual visual source hashes: 30062ae8757be5df18e45da484228a800fd0cb5a74551ee87d7f19aa70b4b892, 3d8f57b5102012cb1b3f6a3950c3200590599613d78b7201ad0b594785bb5429, 8f5cd977312bc0267b1d50e71b931611d4feb624b7fe606f3c1da7fbaaddaf02, c6c1c2ec675b01111b4d07908cfbdb2007faaba9bfeffd3ffea3bad3b08c5379.
Actual rendered visual hashes: 19ff1839706bfbb9ea02160bd7723de754d2d98508f1fc48c5fafa5e036a0f0a, 3a7fc688d294a81c97c2c622ba0bf07bba0f497fd34616265f4b0a5b33afb299, 7674f0af24384219d12ecfd9ef4ec49f341295854d4017666d3c5bd4cf7e639a, e413960273fb3d74679fc34f45d26563ef6f2c5438ed9a8c1b6b40d741dbdbcb.

## gen-audio-2026-03

Perspective: Governance-and-provenance challenger: reviewers follow an audit spine from pinned source through external model dependencies, consent refusals, immutable asset identity, and a named evidence-owner gate.. Pace intent: Deliberate 0.72-speed evidence-led review with Ivo, longer measured beats and explicit negative-evidence framing. (annotation only).

Context notes: unannotated. Agent notes: unannotated (annotations only).

- PASS story/treatment_declared: A substantive perspective annotation is required; labels alone cannot establish story differences.
- PASS output/archived_video_digest: Archived original MP4 bytes must match revision digest and byte size.
- PASS context/domain_grounding: Packaged ready domain, actual evidence IDs and source receipts must bind to this content.
- PASS context/source_dates_and_citations: Source retrievals cannot postdate domain as-of; citations must identify packaged evidence. Undated pages remain explicitly undated.
- PASS context/source_receipt_integrity: 7 local source captures hashed against DomainPack contentHash.
- PASS story/substantive_transcript: 240 words; 175 unique words. Minimum 60/24.
- PASS story/decision_and_structure: Require a specific decision and at least three supported sections with narration notes.
- PASS agent/digest_chain: Archived content/domain/render/approval/inventory/plan/parity and selected video release receipts must agree.
- PASS output/package_output_receipts: Every archived output is hashed against parity; packaged and archived MP4 must be identical.
- PASS output/requested_formats: Requested formats html, adaptiveDeck, pptx, docx, pdf, png, jpeg, remotion must exist in the archived parity receipts.
- PASS agent/authored_visual_receipts: Non-logo authored visual source bytes and actual rendered assets must exist and bind to the packaged story; IDs are ignored for diversity.
- PASS agent/speech_receipts: Actual narration WAV, transcript/profile and local model/fork provenance must bind to this treatment.
- PASS media/media_streams: Decoded media must contain 1080p video and 48kHz stereo audio.
- PASS media/media_quality: No media error findings or clipping; true peak <= -1 dBTP and loudness -16 +/-4 LUFS. Warnings retained for review.
- PASS media/measured_energy_and_pace: Pace is words per decoded minute; speech pace/dynamics/activity/spectrum are measured, not inferred from voice IDs or intent labels.

Actual visual source hashes: 082d07bfbfb339ce2ddb7db49a379b4b16f4ea38b45aac5106dbcd554f0900b3, 08e582dc8262e28b3cb1e5a0311b3c74bc00c95bb59d23d45d49ff71cb9ccc7d, 4bcd015c42578916b46d927927a5d0704b91ed4d0ea70530bf77d14534547a29, 5e3e009d7e0241b6d56da8ba9265096340352d95e6b477a71be0295707cc617a.
Actual rendered visual hashes: 3abebc68728e66cb606626671873bc774ccc31f373582584edfd689ab4c27752, 454bb8938d0af3e50f060aa9d4e2a350f4a03b4a1f49f5a160bf6c3375d14909, 71ddced2cfcf5639f4233a98a6a327999937311dc0fd92104e7307a371a329fa, d022448ee4d576b501a6b4c3894da346542456e9e4cc6a6b0bd083dcabad2c9e.

## gen-audio-2026-04

Perspective: Incident-triage challenger: operators localize the first unavailable boundary across cast validity, local weights, node liveness, speech readiness, protocol state, and mocked connector behavior before deciding to release.. Pace intent: Repaired brisk 1.5-speed failure-boundary walkthrough with Khortana, producing a measured pace shift above the fixed threshold. (annotation only).

Context notes: unannotated. Agent notes: unannotated (annotations only).

- PASS story/treatment_declared: A substantive perspective annotation is required; labels alone cannot establish story differences.
- PASS output/archived_video_digest: Archived original MP4 bytes must match revision digest and byte size.
- PASS context/domain_grounding: Packaged ready domain, actual evidence IDs and source receipts must bind to this content.
- PASS context/source_dates_and_citations: Source retrievals cannot postdate domain as-of; citations must identify packaged evidence. Undated pages remain explicitly undated.
- PASS context/source_receipt_integrity: 7 local source captures hashed against DomainPack contentHash.
- PASS story/substantive_transcript: 225 words; 165 unique words. Minimum 60/24.
- PASS story/decision_and_structure: Require a specific decision and at least three supported sections with narration notes.
- PASS agent/digest_chain: Archived content/domain/render/approval/inventory/plan/parity and selected video release receipts must agree.
- PASS output/package_output_receipts: Every archived output is hashed against parity; packaged and archived MP4 must be identical.
- PASS output/requested_formats: Requested formats html, adaptiveDeck, pptx, docx, pdf, png, jpeg, remotion must exist in the archived parity receipts.
- PASS agent/authored_visual_receipts: Non-logo authored visual source bytes and actual rendered assets must exist and bind to the packaged story; IDs are ignored for diversity.
- PASS agent/speech_receipts: Actual narration WAV, transcript/profile and local model/fork provenance must bind to this treatment.
- PASS media/media_streams: Decoded media must contain 1080p video and 48kHz stereo audio.
- PASS media/media_quality: No media error findings or clipping; true peak <= -1 dBTP and loudness -16 +/-4 LUFS. Warnings retained for review.
- PASS media/measured_energy_and_pace: Pace is words per decoded minute; speech pace/dynamics/activity/spectrum are measured, not inferred from voice IDs or intent labels.

Actual visual source hashes: 3ce8f0b3b989976242e321aaed1f70c21bddf3a83eb83327e322c83d7b377915, 79f2553eeb1f59b49b5dc465d91823cb7fa0c2a90f4732d0bb6c59e161d9f10d, caffc482a8bbf26dc0582f9e7e6b17ca34150895b2c04adb24871e247818833d, f85b710af344761f7b1908cfe9d7ac6ce07505d15c865c4f4e5d8216da775efb.
Actual rendered visual hashes: 1fb4fd7e8e9370382a52dbc32b2dce69ac76acec7b3f3ecc220b4d01e42c54a0, 50155e2169ebfef20980dcda93abda590ba294430384d00c22886fbe8e1ccdb4, 888c5dacd3ea939932c36bb64d04e03d7a5782c2990fb0a8a5d03614465e15f2, ab424a5fe96faad95f0629ed708bcba1ecc300a558e5866000fd293687c0b0b2.

## Limits

These local receipt and media checks do not establish factual truth beyond supplied evidence, human story quality, perceived voice similarity or accessibility in every viewer. Existing analysis is reused only for matching MP4 bytes and current measurement fields; use --force to remeasure. Full source URLs, package/file hashes, measurements and reasons are retained in report.json. No source render or package is modified.
