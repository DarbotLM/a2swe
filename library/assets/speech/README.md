# Local voice catalog

`voice-profiles.json` is the shared registry consumed by the desktop voice menu,
CLI and core production narration. It contains every English stock pack in the
pinned Kokoro v1 bank (20 US, 8 UK), all nine Gen-Audio agent personas, and
`flo_voice`. There is no default voice: `agents` maps each agent name to its own
profile and `selectionPolicy` (default agent, `onUnmapped`, `derivePool`) decides
the rest. See docs/content/pipeline/research-and-narration.md.

Gen-Audio supplies persona names and descriptions in
`crates/gen-audio-core/src/catalog.rs`. Alice (`af_heart`) and Frank
(`am_michael`) preserve its explicit pack references. Other mappings are a2swe
stock-pack interpretations: Anton/`am_eric`, Khortana/`af_kore`,
Rocky/`am_onyx`, Optimus/`am_fenrir`, Nova/`af_nova`, Ivo/`am_echo`,
Sable/`af_nicole`. These aliases are working synthesis recipes, not recordings
of upstream actors. VibeVoice, livevoice and PersonaPlex assets are not relabeled
as Kokoro voices; multilingual packs outside English are not exposed by this
English-only production path.

`flo_voice` mixes 55% `af_bella`, 30% `af_sarah` and 15% `af_heart`, with a
1.08 default speed. The artistic direction is a bright, friendly American
commercial spokesperson. This is an original synthetic stock blend, not Flo,
Stephanie Courtney, or Progressive audio; no reference recording or clone is
used and perceived similarity is not verified.

The generated producer implements Gen-Audio's `blend_vectors` weighted float32
sum of equal-shaped Kokoro tensors. Both torch and ONNX receive the same resolved
tensor and Misaki phonemes. Metadata records the profile recipe, tensor and
phoneme hashes, installed fork provenance, pinned model hashes and raw/mastered
audio measurements. Invalid weights, missing packs, mixed languages, duplicate
parts, non-finite data and tensor shape mismatches fail before inference.
A canonical `voice.speed` overrides the profile's default speed.

```powershell
npm run a2swe -- voice-profiles
npm run a2swe -- audio-render --root PROJECT --engine both --voice flo_voice
```

Use `ContentIR.voice.profileId: "flo_voice"` for video production. The same
resolver is used by audio auditions and core-generated MP4 narration. Select a
voice under the new project's Pro controls. No Gen-Audio checkout or additional
runtime install is required after the catalog integration.

## Project narrators

Each project names its narrator in `projects/<id>/canonical/content-ir.json`:
`voice.profileId` for a stock pack or persona, or `voice.agentName` for a node-agent
blend (profile ids with hyphens are reached through the agent registry). No two projects
share a resolved voice; `tests/core/voice-profiles.test.ts` enforces it. A project without
either field falls back to `selectionPolicy` (the default agent voice), so give every new
project its own voice. British (`b*_`) voices read "Copilot" correctly only with a
`"Copilot": "co pilot"` pronunciation, so those projects carry one.

| Project | Voice field | Profile | Why |
| --- | --- | --- | --- |
| agent-365 | agentName `darbotlabs` | `agent-darbotlabs` | bright, steady executive voice for a governance control-plane briefing |
| copilot | profileId `alice` | `alice` | warm onboarding guide for the choose-the-right-Copilot explainer |
| copilot-code | agentName `darbot-devbox2` | `agent-darbot-devbox2` | the darbot-code node agent's light, quick voice for a coding product |
| copilot-plugins-2026 | agentName `darbotlm` | `agent-darbotlm` | brisk mixed-timbre explainer for the plugins and connectors analysis |
| copilot-studio-2026 | agentName `devbox3-agentworkshop-hub` | `agent-devbox3-agentworkshop-hub` | workshop-hub maker voice for the Copilot Studio platform briefing |
| copilot-studio-agent-workflows | profileId `af_jessica` | `af_jessica` | clear, practical US voice for a step-by-step agent-flow briefing, distinct from the copilot explainer |
| copilot-studio-build-to-copilot | profileId `af_river` | `af_river` | calm walkthrough voice for the build-and-publish guide |
| datadog-cowork-plugin | profileId `am_adam` | `am_adam` | plain engineering voice for the Datadog connector briefing |
| ignite-copilot | profileId `bm_lewis` | `bm_lewis` | measured British voice for the internal Ignite engineering recap |
| mai-code-2 | profileId `optimus` | `optimus` | assertive product-review voice for a model routing comparison |
| microsoft | profileId `bf_isabella` | `bf_isabella` | poised British voice for the Microsoft portfolio map |
| microsoft-autopilot-agents | profileId `bm_george` | `bm_george` | formal British voice for a bounded standing-role briefing |
| microsoft-plugin-architecture | profileId `af_aoede` | `af_aoede` | measured US voice for the architecture standard; reads REST API and MCP cleanly where bm_daniel did not |
| power-platform-2026 | agentName `devbox4-poweragent` | `agent-devbox4-poweragent` | the poweragent node agent's calm low-register voice for Power Platform ALM |
| power-platform-community-conference | profileId `khortana` | `khortana` | bright, energetic voice for the PPCC conference pitch |
