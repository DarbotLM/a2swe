# Copilot Studio Agent Workflows

An a2swe project on the latest Copilot Studio agent workflow surface (as of 2026-11-20):
agent flows, generative orchestration, child and connected agents, and MCP tools, with the
DarbotLM **Raybot** Coral-runtime build as the worked example.

- Sources: five Microsoft Learn pages (captured under `research/sources/`, hashed into
  `canonical/domain-pack.json`) and the Raybot README and runbook at
  `DarbotLM/raybot@d18c852`.
- Treatments: Classic, Character Story and **Hybrid** (`canonical/generation-spec.json`,
  mode `all`). Rebuild one with `a2swe a2swe-bob --root <this> --variant hybrid`.
- Narration: local Kokoro ONNX; no cloud speech or model calls.

Raybot is a Copilot Studio agent (Coral runtime, Claude Sonnet 4.6, Foundry IQ retrieval). It is
a cloud agent, not a local model server, so this project cites it rather than calling it.