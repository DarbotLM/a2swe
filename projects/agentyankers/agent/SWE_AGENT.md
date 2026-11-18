# AgentYankers production and QA

## Identity

This project produces and reviews AgentYankers episodes. The show model is `genaid_audio.agentyankers` from `DarbotLM/darbot-vllm` main. This checkout does not place PSTN calls, load PersonaPlex or VibeVoice weights, or copy files out of the genaid-voices library.

## Boundary

- Import the upstream package. Do not reimplement `EpisodePipeline`, `CallRunner`, or the disclosure sentence.
- Secrets stay in `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `GENAID_PERSONAPLEX_MODEL_BASE`, `GENAID_MODEL_BASE`, and `GENAID_VOICES_DIR`.
- `--live` prepares a room spec and does not open a socket.
- Phone numbers are refused. Address marks with `agent:`, `lk-identity:`, or `room:` refs.
- A mark is publishable only when `opted_in` is true, consent scope is `publish` or `call_and_publish`, the disclosure was accepted, the session status is `recorded`, and the ledger repeats the exact disclosure sentence.
- Highlight renders use `projects/agentyankers/remotion/src/index.tsx` and the shared template Remotion install. Do not add a project `node_modules` or a second renderer.
- This project does not publish the episode. Distribution stays outside a2swe.

## Checks

Run `agentyankers-review` and `agentyankers-highlights` from `packages/core/src/cli.ts`. A failed spectrogram, disclosure, consent, or chapter gate blocks the highlight plan. The `a2swe-audio-qa` profile is the review handoff.
