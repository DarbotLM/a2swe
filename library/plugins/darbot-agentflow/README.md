# Darbot Agent Flow

One WIQD-compatible Microsoft 365 app package with four evidence-gated workflows:

- `gen-audio` — Select an honest waveform engine, synthesize real speech, apply measured cleanup, and verify audio and desktop release gates.
- `yumlog` — Capture or ingest evidence, build a resumable handoff, verify hashes and MDKG, export AgentCards, and run the production package gates.
- `a2swe` — Create an evidence-bound project, validate canonical inputs, produce the managed release, and verify every registered output and media receipt.
- `insurance_progressive` — Resume a private Progressive project with evidence, privacy, audience, approval, and seven-stage claims checkpoints preserved.

The app composes one declarative agent, four root `agentSkills[]` entries, four
AgentCard 3.1 descriptors, and four Adaptive Card 1.5 step interfaces. The same
package targets Microsoft 365 Copilot Chat and Teams. Card submission reports
progress; it does not execute shell commands or confer publication authority.

## Source of truth

Edit `agentplugin.json` against `agentplugin.schema.json`, then run:

```powershell
node library/plugins/darbot-agentflow/build.mjs
node library/plugins/darbot-agentflow/validate.mjs
```

The builder writes the Teams 1.29 manifest, declarative agent, skill folders,
AgentCards, Adaptive Cards, lifecycle file, and icons. Generated skill folders
stay below the Cowork and declarative-agent companion limits.

## WIQD lifecycle

WIQD recognizes this project structurally from `m365agents.yml` and
`appPackage/manifest.json`; a historical `wiqd.plugin.json` is not required.

```powershell
Set-Location library/plugins/darbot-agentflow
wiqd auth login --interactive
wiqd plugin validate --mode source --env dev
wiqd plugin provision --env dev
wiqd plugin package --env dev
wiqd plugin validate --mode package --env dev --package-file "<zip>"
```

Provisioning, package validation, sharing, and publishing require Microsoft 365
tenant authentication and explicit user authorization. Successful source
generation is not proof of tenant policy, runtime availability, or Store
approval.

## Card contract

Each workflow skill references its AgentCard and Adaptive Card under
`appPackage/skills/<name>/references`. Submit actions carry:

```json
{
  "operation": "workflow.update",
  "pluginId": "com.darbot.agentflow",
  "workflowId": "<workflow>",
  "schemaVersion": "1.0.0"
}
```

The host adds checkbox and evidence input values. The agent must validate those
values against the workflow evidence rules before updating the checklist.

Provider URLs, private account data, credentials, and tokens are intentionally
not embedded in this package. Open [the plugin reference](https://github.com/DarbotLM/a2swe/tree/main/library/plugins/darbot-agentflow) for the
source location.
