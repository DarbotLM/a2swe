# MAI Code 2: route the work, verify the output

Audience: Engineering executives, platform leaders, and application security teams (general)

Bottom line: route demanding agentic and multi-file work to MAI Code 2, use Code 2 Flash for routine volume, and keep human review, least privilege and tests in the loop.

## Source decision

Approve MAI Code 2 as a routed production coding tier: reserve Code 2 for demanding multi-file work, use Code 2 Flash for routine volume, and enforce human review, least privilege, test evidence and workload-specific evaluation.

## Audience decision focus (interpretation)

Decide architectural fit, integration boundaries, technical validation and the engineering owner of the next gate.

## 1. Route work by complexity

Route complex refactors, deep debugging and repo-wide UI work to MAI Code 2. Use Code 2 Flash for explanations, targeted edits and routine fixes. Measure quality, latency and cost locally.

### Canonical claims

- Microsoft positions MAI Code 2 for demanding, long-horizon agentic coding and MAI Code 2 Flash for high-volume everyday development; the models share a lineage and differ primarily in scale. [ev-positioning, ev-foundry-demand, ev-foundry-flash]

### Audience questions (to evaluate)

- 1. Route work by complexity: What architecture and integration assumptions need validation?
- 1. Route work by complexity: Which dependencies, failure modes and security boundaries affect adoption?
- 1. Route work by complexity: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Microsoft’s announcement and Foundry post distinguish demanding agentic work from high-volume everyday work. This is a routing recommendation, not a universal model ranking.

## 2. Know the technical operating profile

The family accepts text and images, uses sparse Mixture-of-Experts architecture and offers about one million tokens of context. MAI Code 2 is the 77-billion-active model. Azure hosts the variants, so deployment is an access, capacity and governance decision, not a local-weights task.

### Canonical claims

- MAI Code 2 is a text-and-image sparse Mixture-of-Experts model with 77 billion active and about 2.8 trillion total parameters, a 1-million-token context window, configurable reasoning effort, and hosted Azure delivery rather than distributed local weights. [ev-architecture, ev-scale-context, ev-hosted]

### Audience questions (to evaluate)

- 2. Know the technical operating profile: What architecture and integration assumptions need validation?
- 2. Know the technical operating profile: Which dependencies, failure modes and security boundaries affect adoption?
- 2. Know the technical operating profile: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

The model card supplies architecture, scale, one-million-token context and hosted-service details. Treat exact limits and regional terms as deployment checks, because service configuration can change.

## 3. Use evidence, not leaderboard intuition

Microsoft reports near-frontier coding results at lower listed cost, plus strong visual-coding preference. Its caveat matters: performance and price depend on workload, reasoning effort, configuration and promotions. Reproduce representative tasks in the target harness before setting policy.

### Canonical claims

- Microsoft reports that MAI Code 2 reaches 98% of GPT-6.1 Sol performance at 40% of cost and 96% of Claude Opus 5.5 performance at 5% of cost; a blind frontend study favored it over GPT-6 Sol in 64% of comparisons, under workload- and pricing-specific evaluation caveats. [ev-price, ev-visual, ev-comparison-caveat]
- On Microsoft’s MSBench configuration, MAI Code 2 scored 73.2% on DeepSWE 1.1, 84.6% on TerminalBench 2.1 and 43.1% on SWE Atlas, compared with 59.9%, 78.3% and 44.8% for Code 2 Flash; these results are benchmark evidence, not a guarantee for every repository. [ev-benchmarks, ev-comparison-caveat]

### Audience questions (to evaluate)

- 3. Use evidence, not leaderboard intuition: What architecture and integration assumptions need validation?
- 3. Use evidence, not leaderboard intuition: Which dependencies, failure modes and security boundaries affect adoption?
- 3. Use evidence, not leaderboard intuition: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

The package preserves the public performance and cost claims as Microsoft-reported results. It does not convert a promotional benchmark comparison into a general savings guarantee.

## 4. Plan access, customization and provenance

MAI Code 2 is available in GitHub Copilot; Code 2 Flash is in limited-access Foundry preview. Training spans a large code and vision corpus plus 1.4 million post-training prompts. Partner tuning stories suggest potential, but each needs a local holdout evaluation.

### Canonical claims

- MAI Code 2 and Code 2 Flash are available in GitHub Copilot, while Code 2 Flash is in limited-access preview in Microsoft Foundry; Microsoft also presents attributed partner-specific fine-tuning results, which should not be generalized as universal outcomes. [ev-availability, ev-custom-tuning]
- MAI Code 2 training combines public, commercially acquired and crawled code and vision-language data with more than 1.4 million post-training task prompts, about 166 billion trained tokens and 16 task families selected for agentic software engineering. [ev-training-mix, ev-training-scale, ev-training-selection]

### Audience questions (to evaluate)

- 4. Plan access, customization and provenance: What architecture and integration assumptions need validation?
- 4. Plan access, customization and provenance: Which dependencies, failure modes and security boundaries affect adoption?
- 4. Plan access, customization and provenance: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Access availability can change. Partner quotes are attributable evidence, not independent customer validation. Data-card figures describe the training process, not model quality.

## 5. Treat agency as a controlled privilege

Review, scan and test output, and require a human for side effects. Microsoft reports strong prompt-injection resistance but also alignment risks and jailbreak susceptibility. Use a sandbox, least privilege, scoped tools, logging and API freshness checks.

### Canonical claims

- Microsoft directs developers to treat output as a draft, review and security-test code, keep humans in control of side effects, and account for an August 2026 knowledge cut-off and incomplete coverage of recent libraries, APIs and vulnerabilities. [ev-human-review, ev-limitations]
- Safety evaluations report strong indirect prompt-injection resistance and authorization-boundary behavior, but the model card also discloses alignment risks and states that safeguard conflicts can still produce risky agentic behavior, requiring least privilege and monitoring. [ev-prompt-injection, ev-alignment]

### Audience questions (to evaluate)

- 5. Treat agency as a controlled privilege: What architecture and integration assumptions need validation?
- 5. Treat agency as a controlled privilege: Which dependencies, failure modes and security boundaries affect adoption?
- 5. Treat agency as a controlled privilege: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

The package does not claim that classifiers eliminate misuse. Evaluation findings support defense in depth: least privilege, scoped tools, human authorization, test evidence, monitoring and incident response.

## Evidence and sources

- ev-positioning: MAI Code 2 and Code 2 Flash: Everyday coding at scalable prices — https://microsoft.ai/news/introducing-mai-code-2-and-mai-code-2-flash/ (retrieved 2026-11-20T01:22:39.170Z)

- ev-foundry-demand: From model choice to your durable advantage: Build AI that keeps improving — https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/from-model-choice-to-your-durable-advantage-build-ai-that-keeps-improving/4573609 (retrieved 2026-11-20T01:22:39.170Z)

- ev-foundry-flash: From model choice to your durable advantage: Build AI that keeps improving — https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/from-model-choice-to-your-durable-advantage-build-ai-that-keeps-improving/4573609 (retrieved 2026-11-20T01:22:39.170Z)

- ev-architecture: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-scale-context: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-hosted: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-price: MAI Code 2 and Code 2 Flash: Everyday coding at scalable prices — https://microsoft.ai/news/introducing-mai-code-2-and-mai-code-2-flash/ (retrieved 2026-11-20T01:22:39.170Z)

- ev-visual: MAI Code 2 and Code 2 Flash: Everyday coding at scalable prices — https://microsoft.ai/news/introducing-mai-code-2-and-mai-code-2-flash/ (retrieved 2026-11-20T01:22:39.170Z)

- ev-comparison-caveat: MAI Code 2 and Code 2 Flash: Everyday coding at scalable prices — https://microsoft.ai/news/introducing-mai-code-2-and-mai-code-2-flash/ (retrieved 2026-11-20T01:22:39.170Z)

- ev-benchmarks: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-availability: MAI Code 2 and Code 2 Flash: Everyday coding at scalable prices — https://microsoft.ai/news/introducing-mai-code-2-and-mai-code-2-flash/ (retrieved 2026-11-20T01:22:39.170Z)

- ev-custom-tuning: Custom Models — https://microsoft.ai/models/custom-models/ (retrieved 2026-11-20T01:22:39.170Z)

- ev-training-mix: Data Summary for MAI Code 2 — https://microsoft.ai/pdf/MAI-Code-2-Data-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-training-scale: Data Summary for MAI Code 2 — https://microsoft.ai/pdf/MAI-Code-2-Data-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-training-selection: Data Summary for MAI Code 2 — https://microsoft.ai/pdf/MAI-Code-2-Data-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-human-review: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-limitations: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-prompt-injection: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

- ev-alignment: MAI Code 2 and MAI Code 2 Flash Model Card — https://microsoft.ai/pdf/MAI-Code-2-And-MAI-Code-2-Flash-Model-Card.pdf (retrieved 2026-11-20T01:22:39.170Z)

Content digest: 0391b5580b5a016bf44e33a8d5248fab3df2821a1c5124081816693c71e751c4

Domain digest: a6ca9ec52e5a6c2cef251c2c4b9775ae6bb5fcc00956e1e79bf1c170ef0cf9c0