---
name: gen-audio-workflow
description: Use when the user asks to synthesize, inspect, clean, compare, or release audio with gen-audio. Present an evidence-gated step card, resume the current step, validate proof, and name the next honest action.
---

# Gen-Audio Production

Use this skill only for the `gen-audio` repository. Read
`references/workflow.json` before answering, use
`references/agent-card.json` for the agent contract, and use
`references/step-card.json` for the host-compatible Adaptive Card 1.5 payload.

## Required behavior

1. Ask for the current checkout path, requested outcome, and scope. Do not assume the
   repository is available or authenticated.
2. Load the first incomplete step and show the complete 5-step
   checklist. In Copilot Chat and Teams, present or return the card payload from
   `references/step-card.json`; in text-only hosts, render the same fields as a
   compact checklist.
3. Treat a checkbox or text claim as intent only. Mark a step complete only after
   the user supplies the exact evidence named for that step.
4. Preserve failed commands, blockers, hashes, paths, workflow IDs, commit SHAs,
   and human decisions. Never convert a failed or skipped check into a success.
5. Return this output contract: **workflow**, **current step**, **status**, **evidence**,
   **blockers**, **next command**, and **next human decision**.
6. Never expose secrets, tokens, private files, or customer-only content in a
   card. Private evidence is described by path and digest unless the user is
   authorized to include the content.
7. Do not provision, publish, share, or release automatically. Those operations
   require the user's explicit instruction and the required platform authentication.

## Evidence-gated steps

1. **Inspect runtime and evidence** — Read the request, selected persona, target duration, output path, and engine capabilities. Confirm that the selected waveform engine is locally available and that Misaki is treated only as G2P preprocessing.
   - Command: `git status --short; python -m gen_audio.cli.render_speech --help`
   - Evidence: Selected engine, source text, model/runtime readiness, repository status, and intended output path.
   - Block when: A required model, worker, voice reference, or source text is unavailable; do not invent speech.

2. **Render actual speech** — Render the requested text through the selected adapter and retain the manifest with engine, voice, sample rate, duration, and speaker offsets.
   - Command: `python -m gen_audio.cli.render_speech --engine <engine> --voice <voice> --output <output.wav>`
   - Evidence: Existing WAV, JSON receipt, SHA-256, sample rate, duration, and actual spoken-text provenance.
   - Block when: The engine refuses the request, the output is missing, or the receipt does not claim synthesized speech.

3. **Apply the measured cleanup contract** — Use the AgentVoice 24 kHz cleanup profile for voice samples, or the publish profile for other release audio. Record quality-before and quality-after metrics.
   - Command: `python -m gen_audio.cli.improve <input.wav> -o <output.wav> --profile agentvoice_24k`
   - Evidence: Cleanup receipt, input/output hashes, spectral and loudness measurements, and 24 kHz output.
   - Block when: Quality measurements regress, the profile is unsupported, or the source/output hashes cannot be recorded.

4. **Inspect waveform and provenance** — Review spectrogram, cube or editor measurements as applicable. Confirm that the spoken sample is not presented as an original or cloned identity recording.
   - Command: `python -m gen_audio.cli.spectrogram <output.wav> -o <spectrogram.json>`
   - Evidence: Measured artifact, receipt consistency, identity note, and any reviewer notes.
   - Block when: The artifact lacks provenance or the card claims identity, emotion conditioning, or original speech that is not supported.

5. **Verify release gates** — Run focused Python and Rust checks, the desktop production build, and the release gate. Push only after the exact commit is built successfully.
   - Command: `cargo test --workspace --exclude gen-audio-desktop; npm --prefix apps/desktop run build; pwsh -File scripts/lib/release-gate.ps1 -Dist apps/desktop/dist`
   - Evidence: Passing command output, commit SHA, and successful GitHub CI/CodeQL/Pages runs.
   - Block when: Any build, test, release gate, or GitHub workflow fails.

## AgentCard action payload

For an Adaptive Card submission, interpret:

- `operation: "workflow.update"`
- `workflowId: "gen-audio"`
- `pluginId: "com.darbot.agentflow"`
- one boolean and evidence field per listed step

Validate every claimed completion against the evidence rules above. Return an
updated checklist; never imply that the submit action itself executed a command.
