# Gen-Audio governance case: prove every artifact before it can speak

Audience: Technical leaders, platform operators, engineering managers, and bakeoff reviewers (general)

Governance view: every apparent capability should answer three questions. What code implements it, what external dependency can execute it, and what immutable evidence proves the result? A fixture, mock response or configured adapter does not answer those questions by itself.

## Source decision

Accept Gen-Audio for a governed pilot only when source, model, connector, node, consent and output evidence form one reviewable chain owned by the platform engineering gatekeeper.

## Audience decision focus (interpretation)

Decide architectural fit, integration boundaries, technical validation and the engineering owner of the next gate.

## 1. Separate source-backed code from external execution

At the pinned commit, the Python package and its Tauri shell define contracts and orchestration. They do not bundle model weights, vendor secrets or a private production node. The engineering reviewer must therefore pair each code claim with the external artifact that makes that path executable.

### Canonical claims

- The engine registry is not a runtime loader, and model packs, checkpoints, ONNX files and PersonaPlex weights remain outside the repository. [ev-registry, ev-weights]
- Windows packaging is defined around a Tauri NSIS/MSI build and sidecar MCP handshake, while MP3, LUFS, endpoint auth, GPU cancellation and chunk-and-stitch remain open production work. [ev-windows, ev-open]

### Audience questions (to evaluate)

- 1. Separate source-backed code from external execution: What architecture and integration assumptions need validation?
- 1. Separate source-backed code from external execution: Which dependencies, failure modes and security boundaries affect adoption?
- 1. Separate source-backed code from external execution: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Code presence is not equivalent to deployment capability.

## 2. Make the asset graph the audit spine

The asset envelope turns canonical fields, media checksums and parent identifiers into a stable unit of identity. Relations remain available for inspection, but they do not silently rewrite that identity. A reviewer can follow which script, source, model record and generated media contributed to a published WAV without trusting a display title.

### Canonical claims

- The asset model derives a stable identifier from an allowlisted, digest-bound identity projection, separating hashed identity from unhashed relations, display and extensions. [ev-asset]
- gen-audio is a Python 3.14 toolkit whose publish chain produces mono 24 kHz audio; cube revision is a separate heuristic and does not replace that chain. [ev-python, ev-publish]

### Audience questions (to evaluate)

- 2. Make the asset graph the audit spine: What architecture and integration assumptions need validation?
- 2. Make the asset graph the audit spine: Which dependencies, failure modes and security boundaries affect adoption?
- 2. Make the asset graph the audit spine: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

The stable identifier is a provenance control, not proof that the underlying model was available.

## 3. Preserve honest negative evidence

Connector credentials do not authorize a call unless the explicit live switch is also set. Missing consent blocks Agent Yankers before transport probing, and the default transport refuses to open a real call. These are meaningful negative receipts: the platform remains safe precisely because unavailable, mock and refused states stay visible.

### Canonical claims

- Vendor connectors return mock envelopes unless the explicit live flag and credentials enable an HTTP call; MCP initialize is stateless, while ACP maintains an in-memory session identifier until cancellation. [ev-live, ev-mcp, ev-acp]
- Agent Yankers enforces recorded consent for both agents and people; the default transport and show-audio adapters are not production call or speech runtimes. [ev-consent, ev-stub]

### Audience questions (to evaluate)

- 3. Preserve honest negative evidence: What architecture and integration assumptions need validation?
- 3. Preserve honest negative evidence: Which dependencies, failure modes and security boundaries affect adoption?
- 3. Preserve honest negative evidence: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Do not replace a refusal with synthetic speech, invented connector output or a success-shaped placeholder.

## 4. Use a gate board with named evidence owners

The platform owner records the Windows NSIS and MSI outputs, sidecar protocol handshake, per-node health and readiness, APIM backend policy, model hashes, connector probes and refusal tests. Open controls remain open. The pilot advances only when each row has a digest, a result and an accountable verifier; otherwise the board blocks.

### Canonical claims

- The repository builds per-node service URLs, health and readiness JSON, and Power Table rows, but it does not include an APIM policy or start a production Serve deployment. [ev-serve, ev-power]
- Windows packaging is defined around a Tauri NSIS/MSI build and sidecar MCP handshake, while MP3, LUFS, endpoint auth, GPU cancellation and chunk-and-stitch remain open production work. [ev-windows, ev-open]

### Audience questions (to evaluate)

- 4. Use a gate board with named evidence owners: What architecture and integration assumptions need validation?
- 4. Use a gate board with named evidence owners: Which dependencies, failure modes and security boundaries affect adoption?
- 4. Use a gate board with named evidence owners: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Proposed ownership: platform engineering owns deployment and the release gate; artifact authors own their source receipts.

## Evidence and sources

- ev-python: Architecture — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/ARCHITECTURE.md (retrieved 2026-11-20T12:24:19.510Z)

- ev-publish: Architecture — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/ARCHITECTURE.md (retrieved 2026-11-20T12:24:19.510Z)

- ev-registry: Architecture — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/ARCHITECTURE.md (retrieved 2026-11-20T12:24:19.510Z)

- ev-weights: Voices — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/VOICES.md (retrieved 2026-11-20T12:24:19.589Z)

- ev-serve: Per-node Serve and APIM — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/SERVE_APIM.md (retrieved 2026-11-20T12:24:19.518Z)

- ev-power: Per-node Serve and APIM — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/SERVE_APIM.md (retrieved 2026-11-20T12:24:19.518Z)

- ev-live: Connectors — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/CONNECTORS.md (retrieved 2026-11-20T12:24:19.529Z)

- ev-mcp: Connectors — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/CONNECTORS.md (retrieved 2026-11-20T12:24:19.529Z)

- ev-acp: Architecture — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/ARCHITECTURE.md (retrieved 2026-11-20T12:24:19.510Z)

- ev-asset: Asset object model v1 — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/ASSET_OBJECT_MODEL.md (retrieved 2026-11-20T12:24:19.543Z)

- ev-consent: Agent Yankers — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/AGENT_YANKERS.md (retrieved 2026-11-20T12:24:19.562Z)

- ev-stub: Agent Yankers — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/AGENT_YANKERS.md (retrieved 2026-11-20T12:24:19.562Z)

- ev-windows: Production completion — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/PRODUCTION_COMPLETION_SPEC.md (retrieved 2026-11-20T12:24:19.571Z)

- ev-open: Production completion — https://raw.githubusercontent.com/darbotlabs/gen-audio/1ade3411d21b13c87032635e7c19d755e20a3841/docs/PRODUCTION_COMPLETION_SPEC.md (retrieved 2026-11-20T12:24:19.571Z)

Content digest: c63dd94d1e4194c76b1744edcf08c000c2700a9e3494db83fd07caf780bd9348

Domain digest: 6dce1f7d7e57a96d11d4bc34c94b1d76dba0e846a06aa11ca60a7038f0c4e9aa