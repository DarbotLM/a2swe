# AgentYankers

Production and QA for the DarbotLabs AgentYankers podcast. The show model stays in `genaid_audio.agentyankers` on `main` of the private `DarbotLM/darbot-vllm` repo (schema `agentyankers/v1`). This project does not copy voice assets from `DarbotLM/genaid-voices`.

LiveKit agents voiced with PersonaPlex call opted-in marks and improvise. The podcast layer replays highlights with VibeVoice host commentary, a fake crowd laugh, and other show audio. GenAID Audio stitches the episode. a2swe reviews the export and can render a highlight audiogram with the shared Remotion template.

## Dependency

Set `PYTHONPATH` to a checkout of `DarbotLM/darbot-vllm`. Do not vendor that package or its voice library.

```powershell
$env:PYTHONPATH = "C:\src\darbot-vllm"
python projects\agentyankers\scripts\produce_episode.py --out projects\agentyankers\episodes\ep-streetlight-feelings
```

`--live` writes a redacted LiveKit room plan and does not open a room. `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `GENAID_PERSONAPLEX_MODEL_BASE`, `GENAID_MODEL_BASE`, and `GENAID_VOICES_DIR` stay in the environment. The script removes their values from anything it writes.

## Guardrails

- `require_publish_consent` allows only `publish` and `call_and_publish`.
- The recording disclosure sentence is fixed. Show notes, the rundown, and the highlight video carry it.
- Marks are `agent:`, `lk-identity:`, or `room:` refs. Phone numbers are refused, and the error does not echo the match.
- The fixture index includes Night Desk (call and publish), Glen from Accounting (call only), and Unlisted Switchboard (no opt-in). Only Night Desk is in the fixture episode.

## Review

`projects/agentyankers/episodes/ep-fixture-moonlight` is a fictional four-second episode with a generated tone, not a voice asset.

```powershell
node packages\core\src\cli.ts agentyankers-review --root projects\agentyankers\episodes\ep-fixture-moonlight --out projects\agentyankers\qc\episode-review.json
node packages\core\src\cli.ts agentyankers-highlights --root projects\agentyankers\episodes\ep-fixture-moonlight --out projects\agentyankers\qc\highlights
```

The review checks the voicemapper spectrogram gate (at least 0.50 seconds, clipping at most 1%, a non-empty spectrogram, finite RMS) against `quality.json` and again against `episode.wav`, the exact disclosure, publish consent for every mark in the show notes and session ledger, and chapter agreement across `chapters.json`, the rundown, show notes JSON, and show notes markdown.

Media review opens `episode.wav`, attaches those findings, and uses the chapters as cues when no subtitle file is present. The `a2swe-audio-qa` agent profile covers this episode path as well as Remotion narration QA.

## Highlight video

`agentyankers-highlights` writes `highlight-plan.json` only after the episode review passes. The composition is `remotion/src/index.tsx` (`AgentYankersHighlight`). Render it with the shared template Remotion binary when `template/node_modules` is installed. This project does not install a second Remotion runtime.

The first 45 frames of each clip show the recording disclosure over the audiogram.
