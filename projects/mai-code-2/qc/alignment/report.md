---
title: mai-code-2 audience alignment
description: Semantic alignment ranking of claims, sections and video scenes for internal and external audiences.
---

Analyzed the release content on 2026-11-20 with sentence-transformers/all-MiniLM-L6-v2 at 1110a243, run locally.

* Declared distribution: external
* Derived from cited sources: external
* Evaluated as: **external**

| Audience | Ready | Readiness | Blockers | Warnings | Shareable evidence |
| --- | --- | --- | --- | --- | --- |
| Internal: account team and leadership | yes | 100% | 0 | 7 | 19 of 19 |
| External: customer and partner executives | yes | 100% | 0 | 7 | 19 of 19 |

## Sources

| Source | Host | Distribution | Basis |
| --- | --- | --- | --- |
| MAI Code 2 and Code 2 Flash: Everyday coding at scalable prices | microsoft.ai | public | inferred-from-host |
| From model choice to your durable advantage: Build AI that keeps improving | techcommunity.microsoft.com | public | inferred-from-host |
| MAI Code 2 and MAI Code 2 Flash Model Card | microsoft.ai | public | inferred-from-host |
| Data Summary for MAI Code 2 | microsoft.ai | public | inferred-from-host |
| Custom Models | microsoft.ai | public | inferred-from-host |

## Internal: account team and leadership

### Section ranking

| Rank | Section | Score | Relevance | Best-matching priority | Grounding | Decision | Eligible claims | Leakage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2. Know the technical operating profile | 0.70 | 0.23 | platform-strategy | 0.62 | 0.59 | 1 of 1 | 0 |
| 2 | 4. Plan access, customization and provenance | 0.65 | 0.17 | platform-strategy | 0.64 | 0.74 | 2 of 2 | 0 |
| 3 | 3. Use evidence, not leaderboard intuition | 0.61 | 0.34 | decision | 0.50 | 0.37 | 2 of 2 | 0 |
| 4 | 1. Route work by complexity | 0.57 | 0.22 | platform-strategy | 0.47 | 0.53 | 1 of 1 | 0 |
| 5 | 5. Treat agency as a controlled privilege | 0.56 | 0.36 | governance | 0.42 | 0.34 | 2 of 2 | 0 |

### Claim ranking

| Rank | Claim | Score | Relevance | Priority | Evidence support | Eligible |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Microsoft positions MAI Code 2 for demanding, long-horizon agentic coding and MAI Code 2 Flash for high-volume everyday development; the mod | 0.62 | 0.22 | platform-strategy | 0.75 | yes |
| 2 | Microsoft reports that MAI Code 2 reaches 98% of GPT-6.1 Sol performance at 40% of cost and 96% of Claude Opus 5.5 performance at 5% of cost | 0.55 | 0.16 | platform-strategy | 0.63 | yes |
| 3 | MAI Code 2 and Code 2 Flash are available in GitHub Copilot, while Code 2 Flash is in limited-access preview in Microsoft Foundry; Microsoft | 0.53 | 0.16 | platform-strategy | 0.55 | yes |
| 4 | Safety evaluations report strong indirect prompt-injection resistance and authorization-boundary behavior, but the model card also discloses | 0.51 | 0.29 | governance | 0.54 | yes |
| 5 | MAI Code 2 training combines public, commercially acquired and crawled code and vision-language data with more than 1.4 million post-trainin | 0.51 | 0.11 | customer-signals | 0.68 | yes |
| 6 | Microsoft directs developers to treat output as a draft, review and security-test code, keep humans in control of side effects, and account  | 0.50 | 0.23 | accountability | 0.52 | yes |
| 7 | On Microsoft’s MSBench configuration, MAI Code 2 scored 73.2% on DeepSWE 1.1, 84.6% on TerminalBench 2.1 and 43.1% on SWE Atlas, compared wi | 0.44 | 0.12 | platform-strategy | 0.56 | yes |
| 8 | MAI Code 2 is a text-and-image sparse Mixture-of-Experts model with 77 billion active and about 2.8 trillion total parameters, a 1-million-t | 0.42 | 0.07 | platform-strategy | 0.47 | yes |

### Blockers

* None.

### Warnings

* routing-decision: weakly grounded sentence (0.216): "Measure quality, latency and cost locally."
* evidence-economics: weakly grounded sentence (0.31): "Reproduce representative tasks in the target harness before setting policy."
* access-data: weakly grounded sentence (0.284): "Partner tuning stories suggest potential, but each needs a local holdout evaluation."
* access-data: low relevance to internal priorities (0.166).
* guardrails: weakly grounded sentence (0.387): "Review, scan and test output, and require a human for side effects."
* guardrails: weakly grounded sentence (0.342): "Use a sandbox, least privilege, scoped tools, logging and API freshness checks."
* Scene access-data: what is shown does not match what is said (0.211).

## External: customer and partner executives

### Section ranking

| Rank | Section | Score | Relevance | Best-matching priority | Grounding | Decision | Eligible claims | Leakage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2. Know the technical operating profile | 0.74 | 0.28 | architecture-choices | 0.62 | 0.59 | 1 of 1 | 0 |
| 2 | 4. Plan access, customization and provenance | 0.65 | 0.17 | architecture-choices | 0.64 | 0.74 | 2 of 2 | 0 |
| 3 | 1. Route work by complexity | 0.61 | 0.28 | capabilities | 0.47 | 0.53 | 1 of 1 | 0 |
| 4 | 5. Treat agency as a controlled privilege | 0.60 | 0.41 | assurance | 0.42 | 0.34 | 2 of 2 | 0 |
| 5 | 3. Use evidence, not leaderboard intuition | 0.58 | 0.30 | capabilities | 0.50 | 0.37 | 2 of 2 | 0 |

### Claim ranking

| Rank | Claim | Score | Relevance | Priority | Evidence support | Eligible |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Microsoft positions MAI Code 2 for demanding, long-horizon agentic coding and MAI Code 2 Flash for high-volume everyday development; the mod | 0.67 | 0.27 | architecture-choices | 0.75 | yes |
| 2 | Safety evaluations report strong indirect prompt-injection resistance and authorization-boundary behavior, but the model card also discloses | 0.59 | 0.38 | assurance | 0.54 | yes |
| 3 | Microsoft directs developers to treat output as a draft, review and security-test code, keep humans in control of side effects, and account  | 0.52 | 0.25 | risk-mitigation | 0.52 | yes |
| 4 | MAI Code 2 and Code 2 Flash are available in GitHub Copilot, while Code 2 Flash is in limited-access preview in Microsoft Foundry; Microsoft | 0.51 | 0.14 | architecture-choices | 0.55 | yes |
| 5 | MAI Code 2 training combines public, commercially acquired and crawled code and vision-language data with more than 1.4 million post-trainin | 0.51 | 0.11 | architecture-choices | 0.68 | yes |
| 6 | Microsoft reports that MAI Code 2 reaches 98% of GPT-6.1 Sol performance at 40% of cost and 96% of Claude Opus 5.5 performance at 5% of cost | 0.49 | 0.08 | architecture-choices | 0.63 | yes |
| 7 | MAI Code 2 is a text-and-image sparse Mixture-of-Experts model with 77 billion active and about 2.8 trillion total parameters, a 1-million-t | 0.43 | 0.11 | architecture-choices | 0.47 | yes |
| 8 | On Microsoft’s MSBench configuration, MAI Code 2 scored 73.2% on DeepSWE 1.1, 84.6% on TerminalBench 2.1 and 43.1% on SWE Atlas, compared wi | 0.43 | 0.11 | architecture-choices | 0.56 | yes |

### Blockers

* None.

### Warnings

* routing-decision: weakly grounded sentence (0.216): "Measure quality, latency and cost locally."
* evidence-economics: weakly grounded sentence (0.31): "Reproduce representative tasks in the target harness before setting policy."
* access-data: weakly grounded sentence (0.284): "Partner tuning stories suggest potential, but each needs a local holdout evaluation."
* access-data: low relevance to external priorities (0.168).
* guardrails: weakly grounded sentence (0.387): "Review, scan and test output, and require a human for side effects."
* guardrails: weakly grounded sentence (0.342): "Use a sandbox, least privilege, scoped tools, logging and API freshness checks."
* Scene access-data: what is shown does not match what is said (0.211).

## Video scenes: what is said versus what is shown

| Scene | Visual | Similarity | Status |
| --- | --- | --- | --- |
| title | cards | 0.77 | aligned |
| routing-decision | mermaid | 0.61 | aligned |
| technical-profile | mermaid | 0.61 | aligned |
| evidence-economics | marp | 0.37 | weak |
| access-data | mermaid | 0.21 | misaligned |
| guardrails | mermaid | 0.37 | weak |

Scores are cosine similarities of local sentence embeddings, scaled to 0-1 for ranking. They measure semantic closeness, not truth; the ContentIR contract still binds every claim to verbatim evidence.

