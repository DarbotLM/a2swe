---
name: yumlog-workflow
description: Use when the user asks to capture, analyze, harvest, hand off, inspect, or release Yumlog evidence. Present an evidence-gated step card, resume the current step, validate proof, and name the next honest action.
---

# Yumlog Evidence Flow

Use this skill only for the `yumlog` repository. Read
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

1. **Scope evidence source** — Identify the input images, screenshots, video, recording, or existing MDKG source. Decide the output directory and whether OCR is none, Windows AI, or an explicitly configured host.
   - Command: `git status --short; dotnet run --project apps/Yumlog.Native/Yumlog.Native.Cli/Yumlog.Native.Cli.fsproj -c Release -- readiness --ocr none`
   - Evidence: Input count, source paths, output root, OCR mode, and readiness result.
   - Block when: Inputs are missing, output would overwrite existing data, or OCR requirements are not explicitly configured.

2. **Produce portable handoff** — Run the native handoff or harvest operation without provisioning models implicitly. Preserve copied source frames, analysis, session MDKG, and relative paths.
   - Command: `dotnet run --project apps/Yumlog.Native/Yumlog.Native.Cli/Yumlog.Native.Cli.fsproj -c Release -- handoff --input <screenshots> --out-dir <handoff> --ocr none`
   - Evidence: handoff.json, handoff.sha256, analysis.json, session.mdkg, copied input count, and output paths.
   - Block when: The run is partial, a promoted output is incomplete, or resume inputs changed.

3. **Verify manifest and bundle integrity** — Verify every listed payload length and SHA-256, reject missing or duplicate entries, and inspect the AgentCard source/provenance fields.
   - Command: `Paperboy MCP: paperboy.bundle.verify with {"bundlePath":"<handoff-or-bundle>"}`
   - Evidence: Passing integrity report, all hashes, MDKG proof result, and source provenance.
   - Block when: A hash, length, duplicate, missing entry, or source binding fails.

4. **Review AgentCard evidence** — Open the card in Yumlog Studio or the website renderer, review front content and schema-backed back content, and confirm no generated claim exceeds the retained evidence.
   - Command: `dotnet run --project apps/Yumlog.Native/Yumlog.Native.fsproj -c Release`
   - Evidence: Reviewed card JSON, screenshot/receipt, schema validation result, and human review note.
   - Block when: The card is not schema-valid, provenance is absent, or a displayed claim is unsupported.

5. **Build and accept production package** — Build, test, and install the production package only after component version and digest gates pass. Do not change trust, certificates, or service policy silently.
   - Command: `launchers\Build-YumlogProduction.ps1; launchers\Test-YumlogProductionPackage.ps1`
   - Evidence: Successful production package build, acceptance report, component versions, payload digests, and commit SHA.
   - Block when: A component gate, signature check, payload digest, or production self-test fails.

## AgentCard action payload

For an Adaptive Card submission, interpret:

- `operation: "workflow.update"`
- `workflowId: "yumlog"`
- `pluginId: "com.darbot.agentflow"`
- one boolean and evidence field per listed step

Validate every claimed completion against the evidence rules above. Return an
updated checklist; never imply that the submit action itself executed a command.
