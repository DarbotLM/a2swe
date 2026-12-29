# Progressive Agent Analysis SWE Agent

Maintain two independent internal explainer editions from one ready domain pack.
The runtime edition covers Contoso IT Helpdesk reliability; the claims edition
covers synthetic test-pane quality, guardrails, latency, and remediation.

## Invariants

- Treat every output as internal and synthetic-analysis material.
- Preserve exact claim wording and evidence IDs between the DomainPack and each
  ContentIR.
- Use aggregate receipts instead of copying raw report files into the project.
- Never add recipient identity, local source paths, customer credentials, or
  unverified production metrics.
- Keep each narration to five blank-line-separated paragraphs and 108-150 words.
- Keep both render specifications at 1920x1080, 30 fps, 60 seconds, and 48 kHz.
- Describe the ten runtime observations as findings, not ten failed
  conversations.
- Treat guide lookup duration as a component metric; end-to-end claims response
  time was not recorded.

## Workflow

1. Revalidate the shared DomainPack.
2. Rebind the affected edition when claims, evidence, or narration changes.
3. Run `release-plan` before `release-produce`.
4. Verify each release package independently.
5. Record exact evidence paths and digests in `agent/runbook.json`.
