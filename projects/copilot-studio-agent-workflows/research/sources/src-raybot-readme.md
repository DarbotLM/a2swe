# Raybot Runbook — Copilot Studio "Coral" build + UI audit

End-to-end, screenshot-backed runbook for building a helper agent (**Raybot**, an expert on
[Ray](https://docs.ray.io) and Ray clusters) in Microsoft Copilot Studio's new runtime
(codename **Coral**), built entirely via **Playwright MCP** browser automation — plus a
ground-truth DOM/API audit of the Coral UI and the new Workflows designer.

## Start here

| File | What it is |
|---|---|
| [`RUNBOOK.md`](RUNBOOK.md) | The main runbook — every build step with the MCP command(s) / `data-testid`s used and the screenshot captured. Phases 1-7 (Build, Config, Microsoft IQ, Settings, Publish/Preview/Evaluate/Monitor, Teams distribution, Workflow designer + runtime analytics). |
| [`coral-schema/coral-ui-audit.html`](coral-schema/coral-ui-audit.html) | Self-contained interactive report — searchable element table (1,627 elements / 177 testids), observed API map, and a screenshot **Gallery** (95 captures, including the 2026-06-17 and 2026-06-18 workflow sets). Open in a browser. |
| [`screenshot-map.md`](screenshot-map.md) | Old-to-new screenshot crosswalk, and the authority on which screenshot count means what. |
| [`RUNBOOK.legacy.md`](RUNBOOK.legacy.md) | Preserved earlier narrative. |

## Layout

- `*.png`, `raybot-logo.*`, `raybot-icon-*` — the curated Raybot build screenshots + brand assets.
- `captures-2026-06-17/raw/` + `annotated/` — the 2026-06-17 re-audit of the Workflows designer
  (13 node types, one-by-one) and runtime Evaluate/Analytics tabs. `annotated/` adds title banners +
  numbered callout boxes (built by `coral-schema/annotate_batch.py`).
- `coral-schema/` — the ground-truth audit: per-surface DOM dumps (`surfaces/*.json`,
  `ui-elements-dump.json`), `api-schema-map.json`, naming + validation schema, the HTML report and
  its `build-html-report.ps1` / `gallery.json` generators, and the PIL annotation engine
  (`annotate.py`, `annotate_batch.py`).
- `raybot-evalset.csv` — re-runnable 6-question Ray evaluation set.

## Honesty notes

- The audit's `isInteractive` is computed (native-control / href / role / tabindex /
  contenteditable), independent of `data-testid`. `derivedLabel` is a heuristic. The API map is
  **observed** network activity, not a published contract.
- Captures span two dev environments (Cypherdyne `darbot@timelarp.com` for the original build;
  Copilot-DYdev25 `dayour@microsoft.com` for the 2026-06-17 re-audit). Analytics/Monitor metrics show
  zero-traffic empty states — these dev agents have no real end-user traffic.

No emojis anywhere by convention. Plain-text labels only.
