---
title: gen-audio audience alignment
description: Semantic alignment ranking of claims, sections and video scenes for internal and external audiences.
---

Analyzed the release content on 2026-11-20 with sentence-transformers/all-MiniLM-L6-v2 at 1110a243, run locally.

* Declared distribution: external
* Derived from cited sources: external
* Evaluated as: **external**

| Audience | Ready | Readiness | Blockers | Warnings | Shareable evidence |
| --- | --- | --- | --- | --- | --- |
| Internal: account team and leadership | yes | 100% | 0 | 8 | 14 of 14 |
| External: customer and partner executives | yes | 100% | 0 | 8 | 14 of 14 |

## Sources

| Source | Host | Distribution | Basis |
| --- | --- | --- | --- |
| README | raw.githubusercontent.com | public | explicit |
| Architecture | raw.githubusercontent.com | public | explicit |
| Per-node Serve and APIM | raw.githubusercontent.com | public | explicit |
| Connectors | raw.githubusercontent.com | public | explicit |
| Asset object model v1 | raw.githubusercontent.com | public | explicit |
| AgentYankers | raw.githubusercontent.com | public | explicit |
| Agent Yankers | raw.githubusercontent.com | public | explicit |
| Production completion | raw.githubusercontent.com | public | explicit |
| Voices | raw.githubusercontent.com | public | explicit |
| pyproject.toml | raw.githubusercontent.com | public | explicit |

## Internal: account team and leadership

### Section ranking

| Rank | Section | Score | Relevance | Best-matching priority | Grounding | Decision | Eligible claims | Leakage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3. Preserve honest negative evidence | 0.61 | 0.35 | blockers | 0.51 | 0.35 | 2 of 2 | 0 |
| 2 | 4. Use a gate board with named evidence owners | 0.49 | 0.32 | accountability | 0.29 | 0.46 | 2 of 2 | 0 |
| 3 | 2. Make the asset graph the audit spine | 0.44 | 0.18 | governance | 0.47 | 0.34 | 2 of 2 | 0 |
| 4 | 1. Separate source-backed code from external execution | 0.36 | 0.25 | blockers | 0.37 | 0.21 | 2 of 2 | 0 |

### Claim ranking

| Rank | Claim | Score | Relevance | Priority | Evidence support | Eligible |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | gen-audio is a Python 3.14 toolkit whose publish chain produces mono 24 kHz audio; cube revision is a separate heuristic and does not replac | 0.48 | 0.05 | customer-signals | 0.68 | yes |
| 2 | Agent Yankers enforces recorded consent for both agents and people; the default transport and show-audio adapters are not production call or | 0.41 | 0.21 | blockers | 0.38 | yes |
| 3 | Windows packaging is defined around a Tauri NSIS/MSI build and sidecar MCP handshake, while MP3, LUFS, endpoint auth, GPU cancellation and c | 0.39 | 0.26 | platform-strategy | 0.38 | yes |
| 4 | The engine registry is not a runtime loader, and model packs, checkpoints, ONNX files and PersonaPlex weights remain outside the repository. | 0.37 | 0.19 | accountability | 0.52 | yes |
| 5 | The asset model derives a stable identifier from an allowlisted, digest-bound identity projection, separating hashed identity from unhashed  | 0.37 | 0.17 | accountability | 0.61 | yes |
| 6 | The repository builds per-node service URLs, health and readiness JSON, and Power Table rows, but it does not include an APIM policy or star | 0.36 | 0.19 | governance | 0.50 | yes |
| 7 | Vendor connectors return mock envelopes unless the explicit live flag and credentials enable an HTTP call; MCP initialize is stateless, whil | 0.29 | 0.18 | customer-signals | 0.36 | yes |

### Blockers

* None.

### Warnings

* source-contract: weakly grounded sentence (0.328): "At the pinned commit, the Python package and its Tauri shell define contracts and orchestration."
* source-contract: weakly grounded sentence (0.306): "The engineering reviewer must therefore pair each code claim with the external artifact that makes that path executable."
* identity-chain: weakly grounded sentence (0.282): "A reviewer can follow which script, source, model record and generated media contributed to a published WAV without trusting a display title."
* identity-chain: low relevance to internal priorities (0.177).
* permission-chain: weakly grounded sentence (0.281): "These are meaningful negative receipts: the platform remains safe precisely because unavailable, mock and refused states stay visible."
* release-board: weakly grounded sentence (0.199): "Open controls remain open."
* release-board: weakly grounded sentence (0.161): "The pilot advances only when each row has a digest, a result and an accountable verifier; otherwise the board blocks."
* Scene source-contract: what is shown does not match what is said (0.225).

## External: customer and partner executives

### Section ranking

| Rank | Section | Score | Relevance | Best-matching priority | Grounding | Decision | Eligible claims | Leakage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3. Preserve honest negative evidence | 0.55 | 0.28 | assurance | 0.51 | 0.35 | 2 of 2 | 0 |
| 2 | 4. Use a gate board with named evidence owners | 0.48 | 0.31 | assurance | 0.29 | 0.46 | 2 of 2 | 0 |
| 3 | 2. Make the asset graph the audit spine | 0.45 | 0.19 | outcomes | 0.47 | 0.34 | 2 of 2 | 0 |
| 4 | 1. Separate source-backed code from external execution | 0.26 | 0.12 | architecture-choices | 0.37 | 0.21 | 2 of 2 | 0 |

### Claim ranking

| Rank | Claim | Score | Relevance | Priority | Evidence support | Eligible |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | gen-audio is a Python 3.14 toolkit whose publish chain produces mono 24 kHz audio; cube revision is a separate heuristic and does not replac | 0.48 | 0.07 | architecture-choices | 0.68 | yes |
| 2 | The repository builds per-node service URLs, health and readiness JSON, and Power Table rows, but it does not include an APIM policy or star | 0.39 | 0.22 | assurance | 0.50 | yes |
| 3 | Windows packaging is defined around a Tauri NSIS/MSI build and sidecar MCP handshake, while MP3, LUFS, endpoint auth, GPU cancellation and c | 0.38 | 0.25 | capabilities | 0.38 | yes |
| 4 | Agent Yankers enforces recorded consent for both agents and people; the default transport and show-audio adapters are not production call or | 0.38 | 0.18 | assurance | 0.38 | yes |
| 5 | The asset model derives a stable identifier from an allowlisted, digest-bound identity projection, separating hashed identity from unhashed  | 0.35 | 0.15 | capabilities | 0.61 | yes |
| 6 | The engine registry is not a runtime loader, and model packs, checkpoints, ONNX files and PersonaPlex weights remain outside the repository. | 0.30 | 0.12 | architecture-choices | 0.52 | yes |
| 7 | Vendor connectors return mock envelopes unless the explicit live flag and credentials enable an HTTP call; MCP initialize is stateless, whil | 0.29 | 0.18 | architecture-choices | 0.36 | yes |

### Blockers

* None.

### Warnings

* source-contract: weakly grounded sentence (0.328): "At the pinned commit, the Python package and its Tauri shell define contracts and orchestration."
* source-contract: weakly grounded sentence (0.306): "The engineering reviewer must therefore pair each code claim with the external artifact that makes that path executable."
* source-contract: low relevance to external priorities (0.123).
* identity-chain: weakly grounded sentence (0.282): "A reviewer can follow which script, source, model record and generated media contributed to a published WAV without trusting a display title."
* permission-chain: weakly grounded sentence (0.281): "These are meaningful negative receipts: the platform remains safe precisely because unavailable, mock and refused states stay visible."
* release-board: weakly grounded sentence (0.199): "Open controls remain open."
* release-board: weakly grounded sentence (0.161): "The pilot advances only when each row has a digest, a result and an accountable verifier; otherwise the board blocks."
* Scene source-contract: what is shown does not match what is said (0.225).

## Video scenes: what is said versus what is shown

| Scene | Visual | Similarity | Status |
| --- | --- | --- | --- |
| title | cards | 0.37 | weak |
| source-contract | marp | 0.23 | misaligned |
| identity-chain | mermaid | 0.58 | aligned |
| permission-chain | mermaid | 0.52 | aligned |
| release-board | marp | 0.74 | aligned |

Scores are cosine similarities of local sentence embeddings, scaled to 0-1 for ranking. They measure semantic closeness, not truth; the ContentIR contract still binds every claim to verbatim evidence.

