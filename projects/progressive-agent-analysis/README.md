# Progressive Agent Analysis

Internal, evidence-bound a2swe project for two synthetic-agent reviews:

- **Runtime analysis:** Contoso IT Helpdesk runtime evidence
- **Claims analysis:** Claims Assistant conversation evaluation

Each edition produces an independent 60-second, 1920x1080, 30 fps Remotion MP4.
The shared domain remains internal; it does not grant publication or redistribution
rights.

## Evidence

`research/runtime-analysis-receipt.json` and
`research/claims-assistant-receipt.json` retain aggregate findings and the SHA-256
digests of the supplied HTML reports. Recipient names and local filesystem paths
are excluded from the project. Domain evidence quotes are exact substrings of the
receipts and are digest-bound by a2swe.

## Editions

| Edition | Canonical inputs | Release |
| --- | --- | --- |
| Runtime analysis | `canonical/` | `release/` |
| Claims Assistant analysis | `editions/claims-assistant-analysis/` | `editions/claims-assistant-analysis/release/` |

Both scripts contain five narration paragraphs for five a2swe scenes and stay
within the 108-150 word budget for a one-minute target.

## Verified outputs

| Edition | MP4 | Video stream | Release verification |
| --- | --- | --- | --- |
| Runtime | `release/outputs/remotion/dist/render.mp4` | 1,800 frames, 60.000 s, 1920x1080, 30 fps | 35 outputs, media probe passed |
| Claims | `editions/claims-assistant-analysis/release/outputs/remotion/dist/render.mp4` | 1,800 frames, 60.000 s, 1920x1080, 30 fps | 35 outputs, media probe passed |

AAC encoder padding makes the MP4 container report 60.011 seconds; the H.264
video stream is exactly 60.000 seconds. Media analysis records -16 LUFS, 48 kHz
stereo delivery, and zero clipped samples. The superseded timing calibrations
remain local under `qc/revisions/` and are excluded from repository evidence.

## Reproduce

From the repository root:

```powershell
node packages\core\src\cli.ts validate --schema DomainPack `
  --file projects\progressive-agent-analysis\canonical\domain-pack.json

node packages\core\src\cli.ts release-produce `
  --domain projects\progressive-agent-analysis\canonical\domain-pack.json `
  --content projects\progressive-agent-analysis\canonical\content-ir.json `
  --render projects\progressive-agent-analysis\canonical\render-spec.json `
  --approval projects\progressive-agent-analysis\canonical\approval-manifest.json `
  --out projects\progressive-agent-analysis\release

node packages\core\src\cli.ts release-produce `
  --domain projects\progressive-agent-analysis\canonical\domain-pack.json `
  --content projects\progressive-agent-analysis\editions\claims-assistant-analysis\content-ir.json `
  --render projects\progressive-agent-analysis\editions\claims-assistant-analysis\render-spec.json `
  --approval projects\progressive-agent-analysis\editions\claims-assistant-analysis\approval-manifest.json `
  --out projects\progressive-agent-analysis\editions\claims-assistant-analysis\release
```

Verify either package by passing its release root to `release-verify`.
