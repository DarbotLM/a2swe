# Copilot Plugins: one registry, three audiences, still-open boundaries

Audience: Enterprise technology leaders, builders and administrators (general)

Microsoft's September and November 2026 announcements describe one governed registry for users, IT and builders, not one universal plugin format.

## Source decision

Treat the Microsoft Copilot plugin registry as a governance and inventory decision, not a universal package format.

## Audience decision focus (interpretation)

Decide tenant readiness, accountable administrators, access boundaries and the rollout or rollback gate.

## 1. The decision: govern, don't assume one format

The decision is governance and inventory: identify supported hosts, assign ownership, and confirm tenant availability before adopting a package. Do not interpret shared discovery as cross-host package compatibility.

### Canonical claims

- The September 30, 2026 announcement describes a shared plugin catalog for Home (Chat and Cowork), Code, Autopilot, select Microsoft 365 apps and SharePoint, and names Copilot Studio, GitHub Copilot and Microsoft Foundry as future experiences at that time; it does not independently establish current tenant coverage. [ev-05, ev-06]
- This evolving Copilot plugin concept is distinct from GitHub Copilot plugin formats (Agent Plugins 1.0 / legacy GitHub Copilot plugins), Microsoft 365 declarative-agent MCP/API actions, and Dataverse .NET plug-ins; the selected sources describe the Microsoft Copilot registry's own skills/tools/agents packaging and do not establish cross-host or cross-format interchangeability. [ev-01, ev-06]

### Audience questions (to evaluate)

- 1. The decision: govern, don't assume one format: Which tenant prerequisites, permissions and policies must be checked?
- 1. The decision: govern, don't assume one format: Who owns rollout, monitoring, support and rollback?
- 1. The decision: govern, don't assume one format: What licensing, data handling and governance questions remain unresolved?

### Implications to assess

- Check administrative readiness and policy constraints against the cited sources.
- Define a controlled rollout and a measurable operational acceptance gate.

### Speaker notes

Announced Sep 30, 2026 (src-registry) and reiterated at Ignite Nov 12-16, 2026 (src-ignite). Decision framing is this package's editorial synthesis, labeled as such, not a direct Microsoft claim.

## 2. What users gain

A plugin can contain any combination of reusable skills, tools including connectors, and agents that orchestrate toward a goal. Microsoft announced Plugins navigation in Copilot Home and a public Plugin Catalog for November 17. These announcements do not establish availability in your tenant.

### Canonical claims

- A Copilot plugin can contain any combination of skills (reusable instructions), tools (defined inputs/outputs/permissions, including connectors), and agents that orchestrate toward a goal. [ev-01, ev-07]
- Microsoft reported more than 100 plugins at registry introduction and announced a public Plugin Catalog at aka.ms/plugins for Nov 17, 2026; these are announcement claims, not independently observed availability. [ev-03, ev-10]

### Audience questions (to evaluate)

- 2. What users gain: Which tenant prerequisites, permissions and policies must be checked?
- 2. What users gain: Who owns rollout, monitoring, support and rollback?
- 2. What users gain: What licensing, data handling and governance questions remain unresolved?

### Implications to assess

- Check administrative readiness and policy constraints against the cited sources.
- Define a controlled rollout and a measurable operational acceptance gate.

### Speaker notes

Component definitions paraphrase src-ignite (ev-01) and src-registry (ev-07), preserving that any combination is allowed. Catalog launch date Nov 17, 2026 is announced, not independently observed (ev-03, ev-10).

## 3. What IT governs

The announcement places admin review under Agents and Tools in the Microsoft 365 admin center. Admins can enable, disable, block or assign plugins. Richard Hogan reports separate registry and interface rollout stages through late November 2026. Prepare user guidance as labels change; this is reporting, not a tenant test.

### Canonical claims

- IT governs plugins centrally: admins review, approve, assign and enable or disable Microsoft, custom-built and partner plugins under Agents > Tools in the Microsoft 365 admin center / Agent 365 experience. [ev-07, ev-08]
- Independent reporting frames the registry rollout as administrative relabeling as much as new capability: a Message Center post describes a two-stage timeline (registry by late October 2026, UI button renames by late November 2026) that replaces Agents, Agents & Skills and Customize with a single Plugins button, which one independent commentator called sensible but still another terminology change to absorb. [ev-11, ev-12, ev-13, ev-14, ev-15]

### Audience questions (to evaluate)

- 3. What IT governs: Which tenant prerequisites, permissions and policies must be checked?
- 3. What IT governs: Who owns rollout, monitoring, support and rollback?
- 3. What IT governs: What licensing, data handling and governance questions remain unresolved?

### Implications to assess

- Check administrative readiness and policy constraints against the cited sources.
- Define a controlled rollout and a measurable operational acceptance gate.

### Speaker notes

Admin control paraphrases src-registry (ev-08). Rollout timeline and relabeling are practitioner reporting (src-cloudblog, ev-11 to ev-15), citing a Microsoft 365 Message Center post; not an independent tenant test.

## 4. How builders package capabilities

Builders package related capabilities and connector or MCP configuration for one admin review, across supported surfaces. Microsoft reported more than 100 plugins at registry introduction; that is an announced count. Earlier Cowork reporting also highlights usage-based charges. Check current rates, permissions and lifecycle ownership before budgeting.

### Canonical claims

- Builders package skills, connectors and MCP server metadata/configuration into one plugin and publish that package once for admin review, rather than maintaining separate deployment artifacts per Copilot experience. [ev-04, ev-09]
- Microsoft reported more than 100 plugins at registry introduction and announced a public Plugin Catalog at aka.ms/plugins for Nov 17, 2026; these are announcement claims, not independently observed availability. [ev-03, ev-10]
- Separately, Copilot Cowork reached general availability with third-party plugin support (including Miro and Monday.com) and usage-based Copilot Credits pricing, per independent reporting citing a Microsoft GA announcement and an EVP quote. [ev-16, ev-17, ev-18]

### Audience questions (to evaluate)

- 4. How builders package capabilities: Which tenant prerequisites, permissions and policies must be checked?
- 4. How builders package capabilities: Who owns rollout, monitoring, support and rollback?
- 4. How builders package capabilities: What licensing, data handling and governance questions remain unresolved?

### Implications to assess

- Check administrative readiness and policy constraints against the cited sources.
- Define a controlled rollout and a measurable operational acceptance gate.

### Speaker notes

Paraphrases src-registry 'Help developers and partners scale' (ev-09) and the BRK237 session description (ev-04). The 100-plugin figure is announced inventory, not an independently verified count. Earlier Cowork cost context comes from src-petri (ev-16 to ev-18); no current price is asserted.

## 5. Hypothetical: invoice exceptions

Hypothetical example: a finance team's plugin bundles a skill for expense policy, a connector tool for invoice data, and an agent that reconciles items and flags exceptions for human approval, one package, one admin approval, one place to manage updates. This illustrates components working together; it is not a shipped integration, a customer deployment or a measured productivity result.

### Canonical claims

- A Copilot plugin can contain any combination of skills (reusable instructions), tools (defined inputs/outputs/permissions, including connectors), and agents that orchestrate toward a goal. [ev-01, ev-07]
- Builders package skills, connectors and MCP server metadata/configuration into one plugin and publish that package once for admin review, rather than maintaining separate deployment artifacts per Copilot experience. [ev-04, ev-09]

### Audience questions (to evaluate)

- 5. Hypothetical: invoice exceptions: Which tenant prerequisites, permissions and policies must be checked?
- 5. Hypothetical: invoice exceptions: Who owns rollout, monitoring, support and rollback?
- 5. Hypothetical: invoice exceptions: What licensing, data handling and governance questions remain unresolved?

### Implications to assess

- Check administrative readiness and policy constraints against the cited sources.
- Define a controlled rollout and a measurable operational acceptance gate.

### Speaker notes

This scene is an original, explicitly labeled hypothetical illustration built from the documented skills/tools/agents packaging model (ev-01, ev-09). It names no real customer, product integration or measured outcome.

## 6. Boundaries and next actions

The September announcement names Home, Code, Autopilot, selected Microsoft 365 apps and SharePoint, with Studio, GitHub Copilot and Foundry described as future experiences. Verify current coverage rather than treating that dated list as today's guarantee. GitHub plugins, declarative-agent actions and Dataverse plug-ins remain distinct. Next: inventory your extensions, confirm rollout and permissions, prepare user guidance, and govern supported plugins centrally.

### Canonical claims

- The September 30, 2026 announcement describes a shared plugin catalog for Home (Chat and Cowork), Code, Autopilot, select Microsoft 365 apps and SharePoint, and names Copilot Studio, GitHub Copilot and Microsoft Foundry as future experiences at that time; it does not independently establish current tenant coverage. [ev-05, ev-06]
- This evolving Copilot plugin concept is distinct from GitHub Copilot plugin formats (Agent Plugins 1.0 / legacy GitHub Copilot plugins), Microsoft 365 declarative-agent MCP/API actions, and Dataverse .NET plug-ins; the selected sources describe the Microsoft Copilot registry's own skills/tools/agents packaging and do not establish cross-host or cross-format interchangeability. [ev-01, ev-06]

### Audience questions (to evaluate)

- 6. Boundaries and next actions: Which tenant prerequisites, permissions and policies must be checked?
- 6. Boundaries and next actions: Who owns rollout, monitoring, support and rollback?
- 6. Boundaries and next actions: What licensing, data handling and governance questions remain unresolved?

### Implications to assess

- Check administrative readiness and policy constraints against the cited sources.
- Define a controlled rollout and a measurable operational acceptance gate.

### Speaker notes

Scope boundary paraphrases the dated src-registry announcement (ev-06); verify current host and tenant coverage separately. Distinctions from GitHub Copilot plugins, M365 declarative-agent actions and Dataverse plug-ins are editorial framing to prevent overgeneralization, not a compatibility test.

## Evidence and sources

- ev-01: Plugins at Microsoft Ignite 2026 — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/plugins-at-microsoft-ignite-2026/4569951 (retrieved 2026-11-19T23:49:19.969Z)

- ev-03: Plugins at Microsoft Ignite 2026 — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/plugins-at-microsoft-ignite-2026/4569951 (retrieved 2026-11-19T23:49:19.969Z)

- ev-04: Plugins at Microsoft Ignite 2026 — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/plugins-at-microsoft-ignite-2026/4569951 (retrieved 2026-11-19T23:49:19.969Z)

- ev-05: Introducing the plugin registry - one place to discover and govern plugins for Microsoft Copilot — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/introducing-the-plugin-registry---one-place-to-discover-and-govern-plugins-for-m/4559682 (retrieved 2026-11-19T23:49:23.669Z)

- ev-06: Introducing the plugin registry - one place to discover and govern plugins for Microsoft Copilot — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/introducing-the-plugin-registry---one-place-to-discover-and-govern-plugins-for-m/4559682 (retrieved 2026-11-19T23:49:23.669Z)

- ev-07: Introducing the plugin registry - one place to discover and govern plugins for Microsoft Copilot — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/introducing-the-plugin-registry---one-place-to-discover-and-govern-plugins-for-m/4559682 (retrieved 2026-11-19T23:49:23.669Z)

- ev-08: Introducing the plugin registry - one place to discover and govern plugins for Microsoft Copilot — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/introducing-the-plugin-registry---one-place-to-discover-and-govern-plugins-for-m/4559682 (retrieved 2026-11-19T23:49:23.669Z)

- ev-09: Introducing the plugin registry - one place to discover and govern plugins for Microsoft Copilot — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/introducing-the-plugin-registry---one-place-to-discover-and-govern-plugins-for-m/4559682 (retrieved 2026-11-19T23:49:23.669Z)

- ev-10: Introducing the plugin registry - one place to discover and govern plugins for Microsoft Copilot — https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/introducing-the-plugin-registry---one-place-to-discover-and-govern-plugins-for-m/4559682 (retrieved 2026-11-19T23:49:23.669Z)

- ev-11: Microsoft adds a plugin registry for Copilot — https://themicrosoftcloudblog.com/2026/10/microsoft-adds-a-plugin-registry-for-copilot/ (retrieved 2026-11-19T23:49:24.248Z)

- ev-12: Microsoft adds a plugin registry for Copilot — https://themicrosoftcloudblog.com/2026/10/microsoft-adds-a-plugin-registry-for-copilot/ (retrieved 2026-11-19T23:49:24.248Z)

- ev-13: Microsoft adds a plugin registry for Copilot — https://themicrosoftcloudblog.com/2026/10/microsoft-adds-a-plugin-registry-for-copilot/ (retrieved 2026-11-19T23:49:24.248Z)

- ev-14: Microsoft adds a plugin registry for Copilot — https://themicrosoftcloudblog.com/2026/10/microsoft-adds-a-plugin-registry-for-copilot/ (retrieved 2026-11-19T23:49:24.248Z)

- ev-15: Microsoft adds a plugin registry for Copilot — https://themicrosoftcloudblog.com/2026/10/microsoft-adds-a-plugin-registry-for-copilot/ (retrieved 2026-11-19T23:49:24.248Z)

- ev-16: Copilot Cowork reaches general availability with plugin support — https://petri.com/copilot-cowork-task-automation-microsoft-365/ (retrieved 2026-11-19T23:49:24.552Z)

- ev-17: Copilot Cowork reaches general availability with plugin support — https://petri.com/copilot-cowork-task-automation-microsoft-365/ (retrieved 2026-11-19T23:49:24.552Z)

- ev-18: Copilot Cowork reaches general availability with plugin support — https://petri.com/copilot-cowork-task-automation-microsoft-365/ (retrieved 2026-11-19T23:49:24.552Z)

Content digest: 49cb8402d7fee759a7a64b1374adc79a8447b11208c2d41d6154360b225235d5

Domain digest: 724f254c743cc12ad643c7807c45b3c4e4350e87d9d50363caac73937a9317b4