---
title: progressive-agent-analysis audience alignment
description: Semantic alignment ranking of claims, sections and video scenes for internal and external audiences.
---

Analyzed the release content on 2026-12-09 with sentence-transformers/all-MiniLM-L6-v2 at 1110a243, run locally.

* Declared distribution: internal
* Derived from cited sources: internal
* Evaluated as: **internal**

| Audience | Ready | Readiness | Blockers | Warnings | Shareable evidence |
| --- | --- | --- | --- | --- | --- |
| Internal: account team and leadership | yes | 100% | 0 | 5 | 16 of 16 |
| External: customer and partner executives | no | 0% | 7 | 5 | 0 of 16 |

## Sources

| Source | Host | Distribution | Basis |
| --- | --- | --- | --- |
| Contoso IT Helpdesk runtime analysis receipt |  | internal | explicit |
| Claims Assistant conversation analysis receipt |  | internal | explicit |

## Internal: account team and leadership

### Section ranking

| Rank | Section | Score | Relevance | Best-matching priority | Grounding | Decision | Eligible claims | Leakage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2. The latency tail is operational | 0.52 | 0.25 | customer-signals | 0.56 | 0.26 | 1 of 1 | 0 |
| 2 | 3. Grounding and configuration | 0.47 | 0.27 | decision | 0.49 | 0.21 | 1 of 1 | 0 |
| 3 | 4. Remediate, then remeasure | 0.43 | 0.22 | blockers | 0.39 | 0.36 | 1 of 1 | 0 |
| 4 | 1. Outcomes and concentration | 0.40 | 0.21 | engagement-progress | 0.55 | 0.10 | 2 of 2 | 0 |

### Claim ranking

| Rank | Claim | Score | Relevance | Priority | Evidence support | Eligible |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Seven conversations resolved, three were abandoned, two escalated, and one ended with no recorded outcome. | 0.35 | 0.28 | engagement-progress | 0.39 | yes |
| 2 | Nine tool calls included a 30,500 millisecond WorkdayServer request-time-off step plus connector timeout, rate-limit, and missing-record fai | 0.32 | 0.25 | accountability | 0.29 | yes |
| 3 | The runtime recommendations call for connector verification, unique tool identifiers, and added topic, knowledge, or evaluation coverage for | 0.29 | 0.20 | governance | 0.32 | yes |
| 4 | Seven of thirteen analyzed conversations carried findings, totaling ten observations across nine finding types. | 0.25 | 0.18 | decision | 0.38 | yes |
| 5 | The runtime evidence identifies duplicate tool identifiers and failed Dataverse knowledge retrieval alongside connector and step failures. | 0.22 | 0.14 | accountability | 0.41 | yes |
| 6 | The Contoso IT Helpdesk runtime snapshot covers thirteen analyzed conversations from sixteen reported transcripts. | 0.21 | 0.16 | customer-signals | 0.34 | yes |

### Blockers

* None.

### Warnings

* runtime-outcomes: weakly grounded sentence (0.29): "Several findings can occur in one session, so this is not a simple pass-fail score."
* runtime-configuration: weakly grounded sentence (0.25): "This is integration evidence, not proof of a model failure."
* runtime-remediation: weakly grounded sentence (0.449): "Stabilize dependencies, make tool identifiers unique, repair missing records, restore Dataverse, and retest escalation and abandonment."
* runtime-remediation: weakly grounded sentence (0.324): "Recheck affected conversations and latency in the next review."
* Scene title: what is shown does not match what is said (0.26).

## External: customer and partner executives

### Section ranking

| Rank | Section | Score | Relevance | Best-matching priority | Grounding | Decision | Eligible claims | Leakage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3. Grounding and configuration | 0.00 | 0.25 | joint-actions | 0.49 | 0.21 | 0 of 1 | 1 |
| 2 | 2. The latency tail is operational | 0.00 | 0.34 | risk-mitigation | 0.56 | 0.26 | 0 of 1 | 0 |
| 3 | 1. Outcomes and concentration | 0.00 | 0.24 | outcomes | 0.55 | 0.10 | 0 of 2 | 0 |
| 4 | 4. Remediate, then remeasure | 0.00 | 0.28 | joint-actions | 0.39 | 0.36 | 0 of 1 | 0 |

### Claim ranking

| Rank | Claim | Score | Relevance | Priority | Evidence support | Eligible |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | The runtime evidence identifies duplicate tool identifiers and failed Dataverse knowledge retrieval alongside connector and step failures. | 0.00 | 0.19 | capabilities | 0.41 | no |
| 2 | The Contoso IT Helpdesk runtime snapshot covers thirteen analyzed conversations from sixteen reported transcripts. | 0.00 | 0.13 | risk-mitigation | 0.34 | no |
| 3 | Nine tool calls included a 30,500 millisecond WorkdayServer request-time-off step plus connector timeout, rate-limit, and missing-record fai | 0.00 | 0.19 | risk-mitigation | 0.29 | no |
| 4 | Seven of thirteen analyzed conversations carried findings, totaling ten observations across nine finding types. | 0.00 | 0.14 | joint-actions | 0.38 | no |
| 5 | Seven conversations resolved, three were abandoned, two escalated, and one ended with no recorded outcome. | 0.00 | 0.24 | joint-actions | 0.39 | no |
| 6 | The runtime recommendations call for connector verification, unique tool identifiers, and added topic, knowledge, or evaluation coverage for | 0.00 | 0.33 | joint-actions | 0.32 | no |

### Blockers

* Claim c-runtime-coverage cites 1 internal-only evidence span(s): Contoso IT Helpdesk runtime analysis receipt.
* Claim c-runtime-outcomes cites 1 internal-only evidence span(s): Contoso IT Helpdesk runtime analysis receipt.
* Claim c-runtime-findings cites 1 internal-only evidence span(s): Contoso IT Helpdesk runtime analysis receipt.
* Claim c-runtime-dependencies cites 5 internal-only evidence span(s): Contoso IT Helpdesk runtime analysis receipt.
* Claim c-runtime-configuration cites 2 internal-only evidence span(s): Contoso IT Helpdesk runtime analysis receipt.
* Claim c-runtime-remediation cites 3 internal-only evidence span(s): Contoso IT Helpdesk runtime analysis receipt.
* runtime-configuration narration restates internal-only evidence (Contoso IT Helpdesk runtime analysis receipt, similarity 0.657): "Four knowledge searches ran, but Dataverse failed."

### Warnings

* runtime-outcomes: weakly grounded sentence (0.29): "Several findings can occur in one session, so this is not a simple pass-fail score."
* runtime-configuration: weakly grounded sentence (0.25): "This is integration evidence, not proof of a model failure."
* runtime-remediation: weakly grounded sentence (0.449): "Stabilize dependencies, make tool identifiers unique, repair missing records, restore Dataverse, and retest escalation and abandonment."
* runtime-remediation: weakly grounded sentence (0.324): "Recheck affected conversations and latency in the next review."
* Scene title: what is shown does not match what is said (0.26).

## Video scenes: what is said versus what is shown

| Scene | Visual | Similarity | Status |
| --- | --- | --- | --- |
| title | cards | 0.26 | misaligned |
| runtime-outcomes | mermaid | 0.59 | aligned |
| runtime-dependencies | mermaid | 0.56 | aligned |
| runtime-configuration | marp | 0.55 | aligned |
| runtime-remediation | mermaid | 0.56 | aligned |

Scores are cosine similarities of local sentence embeddings, scaled to 0-1 for ranking. They measure semantic closeness, not truth; the ContentIR contract still binds every claim to verbatim evidence.
