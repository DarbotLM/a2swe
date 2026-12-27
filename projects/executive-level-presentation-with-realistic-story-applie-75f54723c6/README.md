# Governing AI-assisted claims processing

This source project follows a fictional claims team deciding whether to pilot
AI assistance. Its evidence is the December 2023 NAIC Model Bulletin, not a
carrier's operating data or a finding about a particular state's law. The pilot
boundary is a proposal; the story makes no measured cost or cycle-time claim.

Start with `canonical/domain-pack.json` for the evidence and limitations,
`canonical/content-ir.json` for the presentation, and
`narrative/authored-story.json` for the character and hybrid dialogue.
The original character kit is under `assets/characters/`; its inventory paths
are relative to this project. See `agent/SWE_AGENT.md` for the authoring brief.

From the repository root, set `$p` to this project directory and run:

```powershell
node packages/core/src/cli.ts runbook-verify --root "$p"
node packages/core/src/cli.ts release-produce --domain "$p/canonical/domain-pack.json" --content "$p/canonical/content-ir.json" --render "$p/canonical/render-spec.json" --approval "$p/canonical/approval-manifest.json" --out "$p/release"
node packages/core/src/cli.ts release-verify --root "$p/release"
```

Only source inputs and historical review records are distributed here. The
active runbook verifies retained source evidence; production and media QC
must be run again for a new delivery. `qc/review/historical-delivery-runbook.json`
records the digests from the earlier local delivery, not a currently available
set of binaries.
