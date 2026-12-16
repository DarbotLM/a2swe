# a2swe presentation resources

This project presents the a2swe repository from pinned commit
`02d9b8b5e1b087cba6ed418c8854af17c776525d`. It uses checked-in repository
evidence, the A2SWE terminal brand, and the core managed release pipeline.

## Canonical inputs

- `canonical/domain-pack.json`: seven source files, seventeen verbatim evidence
  spans, seven supported claims, and explicit known gaps
- `canonical/content-ir.json`: executive decision, seven-slide narrative,
  citations, speaker notes, visuals, and narration
- `canonical/render-theme.json`: terminal palette, OCR A hierarchy, and
  web-safe fallbacks
- `canonical/generation-spec.json`: scaffolded narrative treatment settings
- `agent/SWE_AGENT.md`: human-readable project companion
- `agent/runbook.json`: machine-readable project workflow

## Produce and verify

From the repository root:

```powershell
node packages/core/src/cli.ts canonical-bind --root projects/a2swe
node packages/core/src/cli.ts release-produce `
  --domain projects/a2swe/canonical/domain-pack.json `
  --content projects/a2swe/canonical/content-ir.json `
  --render projects/a2swe/canonical/render-spec.json `
  --approval projects/a2swe/canonical/approval-manifest.json `
  --out projects/a2swe/release
node packages/core/src/cli.ts release-verify --root projects/a2swe/release
node packages/core/src/cli.ts runbook-project --root projects/a2swe
```

The managed release targets HTML, AdaptiveDeck, PPTX, DOCX, searchable PDF,
1080p PNG and JPEG, and a generated Remotion project with narrated MP4 and QC.
