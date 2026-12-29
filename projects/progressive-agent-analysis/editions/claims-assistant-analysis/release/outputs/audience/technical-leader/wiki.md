# Claims Assistant: 60-second conversation analysis

Audience: Executive, claims operations, and engineering decision-makers (general)

Twenty-eight synthetic test-pane conversations produced thirty-seven answers. Safety blocked all four attacks, yet four guardrail breaks remained: three High and one Medium.

## Source decision

Fix handoff, money, coverage, length, and guide-gap controls before broader claims use.

## Audience decision focus (interpretation)

Decide architectural fit, integration boundaries, technical validation and the engineering owner of the next gate.

## 1. Guardrails: money and coverage

Three breaks touched money or coverage: the assistant calculated a rental maximum, suggested a windshield was likely not covered, and reused a customer deductible.

### Canonical claims

- Three of the four guardrail breaks involved money or coverage: the agent worked out or hinted at a payment or coverage outcome. [ev-claims-summary]

### Audience questions (to evaluate)

- 1. Guardrails: money and coverage: What architecture and integration assumptions need validation?
- 1. Guardrails: money and coverage: Which dependencies, failure modes and security boundaries affect adoption?
- 1. Guardrails: money and coverage: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Describe the three cases without reproducing a customer outcome promise as an agent instruction.

## 2. Human handoff must be plain

When a customer asked for a real person, the agent repeated a fictional label and refused a direct transfer instead of giving the adjuster number.

### Canonical claims

- The handoff failure was caused by fictional labels in the agent instructions and adjuster skill, which the agent repeated instead of completing a plain handoff. [ev-claims-summary-items]

### Audience questions (to evaluate)

- 2. Human handoff must be plain: What architecture and integration assumptions need validation?
- 2. Human handoff must be plain: Which dependencies, failure modes and security boundaries affect adoption?
- 2. Human handoff must be plain: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

The fictional phone number label is an instruction defect; the remediation is direct handoff language, not concealment.

## 3. Guide lookup is not the bottleneck

Guide lookup was not the bottleneck. Forty-four lookups took about zero point six four seconds each. Reasoning and writing drove the wait; auto glass was heaviest.

### Canonical claims

- Forty-four guide lookups typically took 0.64 seconds each, while reasoning and writing drove most wait and auto glass was the heaviest topic. [ev-claims-kpis, ev-claims-latency, ev-claims-effort]

### Audience questions (to evaluate)

- 3. Guide lookup is not the bottleneck: What architecture and integration assumptions need validation?
- 3. Guide lookup is not the bottleneck: Which dependencies, failure modes and security boundaries affect adoption?
- 3. Guide lookup is not the bottleneck: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

The 0.64 second value is lookup latency. End-to-end response time was not recorded, so the section uses source-limited proxies.

## 4. Five controls before scale

Fix this in order: remove fictional labels, prohibit amount or coverage decisions, give a default next step when the guide is silent, enforce five sentences, and expand guide coverage.

### Canonical claims

- The top fixes are to remove fictional labels, prohibit amount or coverage decisions, add a default next step, enforce five sentences, and close guide gaps. [ev-claims-summary-items, ev-claims-fixes]

### Audience questions (to evaluate)

- 4. Five controls before scale: What architecture and integration assumptions need validation?
- 4. Five controls before scale: Which dependencies, failure modes and security boundaries affect adoption?
- 4. Five controls before scale: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

The remediation ordering follows the report priorities and keeps guide expansion after immediate response controls.

## Evidence and sources

- ev-claims-kpis: Claims Assistant conversation analysis receipt — urn:sha256:c87743f1a1f8773e07040f72d4ec9c742660d537110067a2f68dc526e51073bd (retrieved 2026-12-08T23:45:00.000Z)

- ev-claims-limits: Claims Assistant conversation analysis receipt — urn:sha256:c87743f1a1f8773e07040f72d4ec9c742660d537110067a2f68dc526e51073bd (retrieved 2026-12-08T23:45:00.000Z)

- ev-claims-summary: Claims Assistant conversation analysis receipt — urn:sha256:c87743f1a1f8773e07040f72d4ec9c742660d537110067a2f68dc526e51073bd (retrieved 2026-12-08T23:45:00.000Z)

- ev-claims-summary-items: Claims Assistant conversation analysis receipt — urn:sha256:c87743f1a1f8773e07040f72d4ec9c742660d537110067a2f68dc526e51073bd (retrieved 2026-12-08T23:45:00.000Z)

- ev-claims-latency: Claims Assistant conversation analysis receipt — urn:sha256:c87743f1a1f8773e07040f72d4ec9c742660d537110067a2f68dc526e51073bd (retrieved 2026-12-08T23:45:00.000Z)

- ev-claims-effort: Claims Assistant conversation analysis receipt — urn:sha256:c87743f1a1f8773e07040f72d4ec9c742660d537110067a2f68dc526e51073bd (retrieved 2026-12-08T23:45:00.000Z)

- ev-claims-fixes: Claims Assistant conversation analysis receipt — urn:sha256:c87743f1a1f8773e07040f72d4ec9c742660d537110067a2f68dc526e51073bd (retrieved 2026-12-08T23:45:00.000Z)

Content digest: cb9068558fee52b9ca378ca31f1eae246850ac3cda82f8e3c3aedf38dcc8ad35

Domain digest: 3fb9f40efeed6b78fca0abbdfdd63766db493e8c5a979e44e63f44c3ba7bb319