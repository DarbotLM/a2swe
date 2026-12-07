---
name: insurance-progressive-workflow
description: Use when the user asks to inspect, continue, review, or produce a private Progressive Insurance account project. Present an evidence-gated step card, resume the current step, validate proof, and name the next honest action.
---

# Progressive Account Flow

Use this skill only for the `insurance_progressive` repository. Read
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

1. **Select project and agent profile** — Identify one of the five account projects and select the appropriate flobot profile. Keep the selected role active for the session and preserve project-relative paths.
   - Command: `git lfs pull; .\Flobot.ps1 -Profile flobot-claims`
   - Evidence: Selected project, profile, checkout status, Git LFS completion, and project path.
   - Block when: The requested project or profile is unknown, LFS content is missing, or authorization to the private account workspace is unavailable.

2. **Load account and claims context** — Read account instructions, runbook, claims workflow, canonical inputs, and the project AgentCard. Separate sourced customer context from recommendations and known gaps.
   - Command: `Get-Content agent/SWE_AGENT.md; Get-Content agent/runbook.json; Get-Content agent/workflows/claims.md`
   - Evidence: Evidence inventory, current stage, known gaps, audience, and human checkpoints.
   - Block when: Required account guidance is absent or a claim lacks supporting evidence.

3. **Validate canonical project inputs** — Validate the migrated a2swe inputs, source bindings, approvals, and the active project Runbook using the core pipeline.
   - Command: `npm run contracts:check; node packages/core/src/cli.ts runbook-verify --root projects/<project-id>`
   - Evidence: Contract and Runbook verification, digests, source references, and approval status.
   - Block when: A source binding, schema, approval, digest, or required checkpoint fails.

4. **Produce or resume project outputs** — Resume the existing project through the managed release path. Preserve original relative paths and existing render lineage; do not replace private source with synthetic stand-ins.
   - Command: `node packages/core/src/cli.ts release-produce --domain projects/<project-id>/canonical/domain-pack.json --content projects/<project-id>/canonical/content-ir.json --render projects/<project-id>/canonical/render-spec.json --approval projects/<project-id>/canonical/approval-manifest.json --assets projects/<project-id>/asset-bundles --out projects/<project-id>/release`
   - Evidence: Updated release outputs, render lineage, parity manifest, and exact files changed.
   - Block when: A model/runtime dependency, approval gate, private source, or evidence checkpoint remains unresolved.

5. **Complete human release review** — Verify the package and audience-specific outputs, explicitly show the next human checkpoint, and do not publish or share private account material without authorization.
   - Command: `node packages/core/src/cli.ts release-verify --root projects/<project-id>/release; npm run validate:all`
   - Evidence: Passing validation, reviewer decision, known gaps, audience, authorization state, and final artifact paths.
   - Block when: Validation fails, the human checkpoint is missing, private material is not authorized for the target audience, or a customer-result claim is unsupported.

## AgentCard action payload

For an Adaptive Card submission, interpret:

- `operation: "workflow.update"`
- `workflowId: "insurance-progressive"`
- `pluginId: "com.darbot.agentflow"`
- one boolean and evidence field per listed step

Validate every claimed completion against the evidence rules above. Return an
updated checklist; never imply that the submit action itself executed a command.
