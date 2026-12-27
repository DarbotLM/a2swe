# Copilot Plugins: independent output comparison

## Scope and verdict

This project is an evidence-bound executive briefing, not a product demonstration,
installation tutorial, customer case study, or independent benchmark. Its useful
contribution is separating user, administrator and builder decisions while
warning against universal plugin-format compatibility.

**Archived revision:** `copilot-plugins-2026-03`, generated from the installed
0.5.1 application's Tools UI and originally promoted to `release`. The source/package
mismatch is resolved by producing a new package, not by weakening its manifest.

**Video:** [Archived revision 03](../releases/copilot-plugins-2026-03/outputs/remotion/dist/render.mp4)

The archive preserves the original content and playback receipts.
[Current revision 05](../../release/outputs/remotion/dist/render.mp4) uses the DarbotLM narrator.
Its [release review](../review/revision-05-release-review.json) records the caption correction and verification results.

The comparison covers the complete generated narration, every scene, full-track
audio measurements and full-duration decoded video. Revision 03 also played
from start to the `ended` event at normal speed inside the actual native app's
Media review player, with a screenshot at every scene midpoint. This is recorded
browser playback, not continuous human audiovisual observation. No subjective
listening, ASR accuracy, audience engagement or business outcome measurement is
claimed.

## Delivered media and assets

| Property | Revision 03 |
| --- | --- |
| Duration | 164.224 seconds, approximately 2:44 |
| File size | 22,176,178 bytes |
| Video | H.264, 1920x1080, 30 fps, 4,925 frames |
| Audio | AAC, 48 kHz, two channels; local Kokoro Michael voice |
| Structure | Seven scenes, six original visual assets, 20 caption cues |
| Narration | 305 whitespace-delimited words; approximately 111 words/minute including pauses |
| Encoded integrated loudness | -16.1 LUFS |
| Encoded true peak | -1.5 dBTP |
| Loudness range | 3.2 LU |
| Production audio findings | None reported by the built-in full-track audio analysis |
| Native playback | Reached 164.224 seconds and `ended=true`, with no media error |
| MP4 SHA-256 | `24535e4c163dffd474fd8e9404f10f07be8afbe5b162d4cfe26af403a61ef160` |

[The archived visuals](../releases/copilot-plugins-2026-03/outputs/remotion/visuals) include
`01-bottom-line.png`, `02-what-users-gain.png`, `03-what-it-governs.png`,
`04-how-builders-package.png`, `05-hypothetical-workflow.png`, and
`06-boundaries-next-actions.png`.

The original-format Marp, Mermaid and Excalidraw definitions are beside those
PNGs. The complete WAV and synthesis provenance are also retained in the
release. `native-production-result.json` records the successful app operation;
`native-playback.json` records full native-player playback and scene timestamps.

External comparison is deliberately limited to inspected public articles,
Microsoft product screenshots, and accessible video metadata/thumbnail. The
Microsoft Ignite video required sign-in/bot verification. The user explicitly
approved proceeding without external full-video or audio access. Consequently,
there is no defensible external ranking for narration naturalness, music,
microphone quality, audiovisual pacing or complete demonstration quality.

## Five-dimension comparison

| Dimension | Generated project | Microsoft material inspected | Independent commentary inspected |
| --- | --- | --- | --- |
| Tone | Decision-first, analytical and cautious about host boundaries. Less promotional, but denser and more formal than a conversational explainer. | The registry and Ignite articles are benefit-led, positive ecosystem announcements. This describes their written framing, not unobserved video delivery. | Richard Hogan is pragmatic and mildly skeptical about terminology churn. Petri uses accessible news framing and adds cost context. |
| Perspective | Organizes the decision around users, IT and builders, with a clearly labeled hypothetical finance workflow. | First-party product positioning, discovery, administration and publishing. Authoritative evidence of what Microsoft announced, not proof of availability in a particular tenant. | Hogan emphasizes documentation, user preparation and separate registry/UI rollout stages. Petri covers the broader, earlier Cowork announcement rather than the same registry release. |
| Assets | Six original conceptual visuals plus a title scene, citations and burned-in captions. These explain relationships but do not demonstrate the product. | The inspected navigation and catalog screenshots provide real product appearance that the generated diagrams lack. The video thumbnail alone establishes only two presenters at an event venue. | The inspected article text does not establish a complete audiovisual asset sequence. No invented visual comparison is made. |
| Audio | Local Kokoro narration, no licensed music or borrowed presenter audio. Whole-track engineering measurements are available; subjective voice quality is unassessed. | Article audio is not applicable. Full external video audio was unavailable. | Article audio is not applicable. No accessible independent blogger audio track was established. |
| Value | Useful orientation and governance checklist; explicit scope boundaries reduce terminology confusion. Not sufficient for building, installing, securing or administering a real plugin without further documentation. | Strongest for first-party definitions, announced capabilities and product appearance. Does not independently prove deployment success or measured productivity. | Hogan gives more specific change-management advice. Petri adds usage-based cost concerns, but its earlier Cowork coverage must not be presented as registry-launch testing or current pricing. |

These are qualitative editorial comparisons, not a numerical league table.
Announcement recency and publisher independence are not substitutes for direct
product testing.

## Repairs made before the current-source production run

1. Repaired the canonical `summary` and section `body` fields rather than only
   `voice.narration`. The existing `canonical-bind` script derives narration
   from those source fields; the earlier voice-only edit was overwritten.
2. Preserved that plugins may contain **any combination** of components rather
   than implying skills, tools and agents are all mandatory.
3. Changed the catalog launch and supported-host wording to attributed, dated
   announcements instead of claiming independently observed tenant availability.
4. Added user-guidance and cost-monitoring context without asserting current
   prices or invented productivity results.
5. Removed decorative vertical accent rails from the shared video template.
6. Rebuilt the native application as 0.5.1 with the existing build workflow and
   Node 26. The sidepane now has one Project / Workspace list, without directory
   category sections.
7. Fixed the actual startup blocker: the reserved plugin recipe directory was
   incorrectly treated as an installed plugin requiring `plugin.json`.

The repaired canonical narration contains 305 whitespace-delimited words.
The new production run was submitted from the installed native app's actual
Tools UI, using `canonical-bind` followed by a single full-quality
`revision-produce` with `am_michael:kokoro`. No mock application, dummy media,
unit-test script or replacement renderer was used.

The app's resumed chat session could not use its previously selected
`claude-sonnet-5` model because the runtime reported that model unavailable.
Production therefore used the app's existing Tools controls, not a claim that
the chat succeeded. This runtime-model limitation is separate from the resolved
media-package mismatch.

## Baseline findings and retained evidence

The preserved baseline video is 166.549 seconds, 1920x1080 at 30 fps, with
48 kHz AAC audio. Its recorded media outputs all match their original manifest
hashes; the later package failure was a mismatch against changed generator
source, not evidence that the video bytes were corrupted.

The baseline's self-review incorrectly marked the repeated opening as repaired.
The shipped narration still repeated the registry-consolidation thesis. Different
audio or MP4 hashes did not establish a changed script. Preserve that review as
an audit record, not as evidence that the repair occurred.

Baseline whole-track measurements:

| Property | Observation |
| --- | --- |
| Integrated loudness | Approximately -16.1 LUFS |
| True peak | Approximately -1.5 dBTP |
| Clipping | None measured |
| Narration pace | Approximately 111 words/minute, including pauses |
| Channels | Identical mono narration carried in two channels |
| Visual activity | Repeated static holds of approximately 8.5-16.8 seconds |
| Unmeasured | Subjective naturalness, prosody, lip-sync offset and ASR accuracy |

Clean signal measurements do not justify calling the voice human-like or better
than Microsoft or a technology presenter. Similarly, no detected flicker does
not make static narrated slides a demonstration.

The old artifacts and review are retained under `baseline/`; historical videos
remain in the project's `renders/` revision folders. The current-source release
must supersede, not relabel or silently rewrite, the old package.

## Remaining editorial limitations

The format remains a narrated briefing with conceptual assets, not an exercised
tenant workflow. Body text, evidence cards and citation footers compete for
screen space, especially on smaller displays. The hypothetical example is not
proof that a finance integration exists or succeeds. Cost context is a prompt
to investigate, not a licensing or capacity model.

The approximately 111-word/minute delivery remains slow for a concise technology
explainer. The hypothetical workflow still uses handwritten-style labels, unlike
the sans-serif component visual. The synthesis provenance also reveals a
pronunciation defect: the configured `IT` expansion changes the lowercase word
`it` in "it is not a shipped integration" into "I T". Signal-quality measurements
do not detect or excuse that semantic pronunciation error. The delivered video
is a usable review artifact, not an editorially flawless publication master.

Microsoft's screenshots are more useful for recognizing the actual UI. Hogan's
article is more specific about organizational change. The generated piece is
most useful as a concise cross-audience synthesis with explicit boundaries.

## Sources and evidence boundaries

1. Microsoft, [Plugins at Microsoft Ignite 2026](https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/plugins-at-microsoft-ignite-2026/4569951),
   November 12, 2026. Article text plus navigation/catalog screenshots inspected.
2. Microsoft, [Introducing the plugin registry](https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/introducing-the-plugin-registry---one-place-to-discover-and-govern-plugins-for-m/4559682),
   September 30, 2026. Article text inspected.
3. Richard Hogan, The Microsoft Cloud Blog,
   [Microsoft adds a plugin registry for Copilot](https://themicrosoftcloudblog.com/2026/10/microsoft-adds-a-plugin-registry-for-copilot/),
   October 13, 2026. Non-Microsoft practitioner commentary based on a Microsoft
   announcement, not independent product testing.
4. Petri, [Copilot Cowork task automation](https://petri.com/copilot-cowork-task-automation-microsoft-365/),
   June 16, 2026. Earlier, broader context; not the Ignite registry release.
5. Microsoft AI Cloud Partner Program,
   [Make Copilot Your Own: Plugins, Skills, and Extensibility](https://www.youtube.com/watch?v=llWUmF3HArg),
   November 19, 2026. Metadata and thumbnail only; full playback/audio unavailable.

Tech Hub's aggregation of a Microsoft Developer GitHub Copilot video was excluded
as independent blogger evidence: republishing a link does not change the original
publisher or make its product scope equivalent.

Detailed source classifications are in `source-assessment.json`. External access
limitations are recorded in `external-video-access.json`. Native UI screenshots
record the actual installed application and production controls.
