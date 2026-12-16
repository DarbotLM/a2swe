---
title: a2swe repository presentation companion
description: Evidence-bound project projection for the complete a2swe presentation resource set.
---

# a2swe repository presentation companion

## Project brief

- Domain: DarbotLM/a2swe repository at commit `02d9b8b5e1b087cba6ed418c8854af17c776525d`
- Audience: repository owners, engineering leaders, platform teams, and presentation producers
- Decision: prove the managed evidence-to-release chain with one complete repository-backed project
- Language: English
- Brand: checked-in A2SWE terminal identity with OCR A and web-safe fallbacks
- Distribution: external source set; publication and reuse rights remain outside the generated release

## Evidence boundary

Canonical sources are pinned GitHub file URLs. Each source hash, evidence quote
digest, claim and output digest is machine-validated. The project deliberately
does not infer customer outcomes, rollout status, approval, or publication
permission.

## Gate record

| Gate | Status | Evidence path | Notes |
| --- | --- | --- | --- |
| Domain | In progress | `canonical/domain-pack.json` | Pinned sources and supported claims authored; validation pending |
| Content | In progress | `canonical/content-ir.json` | Executive narrative and seven evidence-linked sections authored |
| Brand | In progress | `canonical/render-theme.json` | Checked-in terminal palette and OCR A hierarchy authored |
| Release | Not started | `release/` | Eight-format production pending |
| QC | Not started | `qc/` | Release and visual review pending |

## Stage ledger

| Stage | Status | Owner | Evidence and next action |
| --- | --- | --- | --- |
| Scaffold | Complete | a2swe | `project-init` created the fresh project structure |
| Research | Complete | Copilot | Seven source files and seventeen exact evidence spans collected |
| Content | In progress | Copilot | Run canonical binding and validate the authored package |
| Render | Not started | Copilot | Generate the complete output set |
| QC | Not started | Copilot | Verify parity, output digests, Office surfaces and visual thumbnails |
| Delivery | Not started | Owner | Record verified artifacts and keep publication separate |

## Artifact record

| Artifact | Path | Verification |
| --- | --- | --- |
| Domain pack | `canonical/domain-pack.json` | Source and evidence hashes authored |
| Content IR | `canonical/content-ir.json` | Claims and citations authored |
| Render theme | `canonical/render-theme.json` | Official terminal palette and fallback typography |
| Generation settings | `canonical/generation-spec.json` | Narrative variants retained from project scaffold |
| Runbook | `agent/runbook.json` | Machine-readable project state |
| Release | `release/` | Pending production |
| QC index | `qc/index.json` | Pending project QC population |

## Resume rules

1. Verify that `main` and all incorporated worktrees and branches have not moved beyond the pinned commit.
2. Rehash every source and evidence quote before changing the DomainPack.
3. Run `canonical-bind`, then `release-produce`, `release-verify`, and `runbook-project`.
4. Review editable and rendered surfaces; do not treat file presence or syntax success as human approval.
5. Keep distribution, sharing, tenant provisioning, and publication decisions outside this project.
