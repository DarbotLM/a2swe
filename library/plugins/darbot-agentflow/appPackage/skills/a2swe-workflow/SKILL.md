---
name: a2swe-workflow
description: Use when the user asks to initialize, produce, review, repair, or release an a2swe project. Present an evidence-gated step card, resume the current step, validate proof, and name the next honest action.
---

# A2SWE Release Flow

Use this skill only for the `a2swe` repository. Read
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

1. **Initialize and scope project** — Create or identify the project, persist the generation request, and review the project Runbook and domain state without inventing unsupported entity matches.
   - Command: `node packages/core/src/cli.ts project-init --id <project-id> --name <name> --kind <kind> --as-of <date> --out projects/<project-id>`
   - Evidence: Project path, generation request, domain pack state, Runbook, and evidence source inventory.
   - Block when: The project ID collides, domain state is unavailable, or an entity identity remains ambiguous without a decision.

2. **Validate canonical inputs** — Validate DomainPack, ContentIR, RenderSpec, ApprovalManifest, and Runbook; require exact domain/content/approval digest relationships.
   - Command: `npm run contracts:check; node packages/core/src/cli.ts runbook-verify --root projects/<project-id>`
   - Evidence: Passing contract and Runbook verification with digests and file paths.
   - Block when: Any schema, digest, claim/evidence, state, approval, or runbook mismatch exists.

3. **Plan release outputs** — Build the release plan from matched content, render, and approval inputs. Keep human review gates visible and do not treat planning as production.
   - Command: `node packages/core/src/cli.ts release-plan --content <content-ir.json> --render <render-spec.json> --approval <approval-manifest.json> --out <release-plan.json>`
   - Evidence: Release plan, selected formats, dependency plan, and any explicit human checkpoint.
   - Block when: The plan requires an unavailable runtime, unapproved asset, or unresolved rights/review decision.

4. **Produce managed release** — Generate the selected package through the core release path; do not add a parallel renderer or downgrade quality thresholds.
   - Command: `node packages/core/src/cli.ts release-produce --domain <domain-pack.json> --content <content-ir.json> --render <render-spec.json> --approval <approval-manifest.json> --assets <asset-bundles> --out <release>`
   - Evidence: Release directory, output digests, parity manifest, asset inventory, and production receipts.
   - Block when: A renderer, asset, speech model, approval, or evidence prerequisite fails.

5. **Verify complete release** — Rehash all outputs, rerun media QC, inspect real video/subtitles/audio, and report any concrete repair before rerunning the same release path.
   - Command: `node packages/core/src/cli.ts release-verify --root <release>; npm run validate:all`
   - Evidence: Release verification receipt, QC index, tests, build output, and all output paths with digests.
   - Block when: A digest, format parity, media QC, contract, build, or test check fails.

## AgentCard action payload

For an Adaptive Card submission, interpret:

- `operation: "workflow.update"`
- `workflowId: "a2swe"`
- `pluginId: "com.darbot.agentflow"`
- one boolean and evidence field per listed step

Validate every claimed completion against the evidence rules above. Return an
updated checklist; never imply that the submit action itself executed a command.
