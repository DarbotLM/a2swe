# Copilot Studio: Build Workflows, Apps and Agents That Surface in Microsoft 365 Copilot

A step-by-step maker guide: build a workflow, an app and an agent in Copilot Studio, then publish the agent so it surfaces in Microsoft 365 Copilot (`@` mention, agent list, Agent Store and org catalog).

## Layout

- `canonical/`: Core-managed DomainPack (9 sources, 24 evidence spans, 8 claims), content IR, render spec and approval manifest.
- `research/guide.md`: Full written step-by-step guide with evidence references.
- `research/sources/`: Microsoft Learn captures (`.html` raw, `.txt` normalized and hashed) and `sources-meta.json`.
- `renders/`: Render rounds with one `revision.json` per revision folder.
- `qc/`: Measured analysis, native Office and alignment evidence.
- `agent/`: Project SWE agent instructions and runbook.
- `release/`: Final eight output formats after promotion.

## Refresh

```powershell
node packages\core\src\cli.ts canonical-bind --root projects\copilot-studio-build-to-copilot
node packages\core\src\cli.ts revision-produce --root projects\copilot-studio-build-to-copilot --variants am_michael:kokoro_onnx
node packages\core\src\cli.ts revisions-analyze --root projects\copilot-studio-build-to-copilot
node packages\core\src\cli.ts office-render --root projects\copilot-studio-build-to-copilot
node packages\core\src\cli.ts runbook-project --root projects\copilot-studio-build-to-copilot
```
