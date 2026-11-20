# Copilot Studio to Microsoft 365 Copilot: a step-by-step build guide

Audience: Makers, solution architects and Power Platform administrators (general)

Build in Copilot Studio, surface in Copilot. This guide walks through building a workflow, an app and an agent, then publishing the agent so people can find and use it inside Microsoft 365 Copilot.

## Source decision

Adopt a repeatable build-publish-surface path for workflows, apps and agents.

## Audience decision focus (interpretation)

Agree architectural fit and tenant readiness, name engineering and administration owners, and define a shared validation gate.

## Pick the building blocks and harness

Start by mapping the job. Use an agent for conversation and judgment, a workflow for repeatable steps, and an app for structured data entry. Reasoning-heavy work runs on the Microsoft Copilot harness; rule-based classic agents and agent flows run on the standard harness.

### Canonical claims

- Copilot Studio builds agents, workflows and agent flows, and those building blocks can be combined so a workflow calls an agent or an agent calls a workflow. [ev-01, ev-02, ev-13]
- Choose the harness first: the Microsoft Copilot harness runs reasoning-heavy agents and workflows; the standard harness runs rule-based classic agents and deterministic agent flows. [ev-04, ev-05, ev-06, ev-09, ev-10]

### Audience questions (to evaluate)

- Pick the building blocks and harness: How do integration and security boundaries map to tenant permissions and policies?
- Pick the building blocks and harness: Which engineering and tenant administration owners must validate prerequisites?
- Pick the building blocks and harness: What technical acceptance, monitoring and rollback criteria govern rollout?

### Implications to assess

- Evaluate architecture and tenant governance together using the cited facts.
- Resolve handoffs between technical leadership and tenant administration before expanding rollout.

### Speaker notes

Evidence: overview and harness articles. Interpretation: harness choice drives billing and capability, so decide it before building.

## Build the workflow

In Copilot Studio select Workflows, then New workflow. Add a trigger and at least one action in the visual designer. To let an agent use it, start the workflow with the When an agent calls the workflow trigger. Classic agents use deterministic agent flows instead.

### Canonical claims

- Choose the harness first: the Microsoft Copilot harness runs reasoning-heavy agents and workflows; the standard harness runs rule-based classic agents and deterministic agent flows. [ev-04, ev-05, ev-06, ev-09, ev-10]
- A workflow is a trigger plus at least one action, and a workflow with the When an agent calls the workflow trigger becomes a tool an agent can use. [ev-06, ev-07, ev-08]

### Audience questions (to evaluate)

- Build the workflow: How do integration and security boundaries map to tenant permissions and policies?
- Build the workflow: Which engineering and tenant administration owners must validate prerequisites?
- Build the workflow: What technical acceptance, monitoring and rollback criteria govern rollout?

### Implications to assess

- Evaluate architecture and tenant governance together using the cited facts.
- Resolve handoffs between technical leadership and tenant administration before expanding rollout.

### Speaker notes

Evidence: workflows overview create steps and the agent-tool trigger; agent flows overview for the standard harness. Interpretation: the trigger choice is what makes a workflow reusable by agents.

## Build the app

Describe the app in plain language. Copilot Studio may ask clarifying questions, then generates an interactive preview you refine through conversation. Publish and share it with selected people. Sharing never grants data access a user did not already have. App creation is still in preview.

### Canonical claims

- Apps are created from a natural-language description, refined in an interactive preview, then published and shared, while data access stays bound to each signed-in user. App creation is in preview. [ev-03, ev-11, ev-12]

### Audience questions (to evaluate)

- Build the app: How do integration and security boundaries map to tenant permissions and policies?
- Build the app: Which engineering and tenant administration owners must validate prerequisites?
- Build the app: What technical acceptance, monitoring and rollback criteria govern rollout?

### Implications to assess

- Evaluate architecture and tenant governance together using the cited facts.
- Resolve handoffs between technical leadership and tenant administration before expanding rollout.

### Speaker notes

Evidence: apps overview and overview preview note. Interpretation: treat apps as a companion surface for structured input, governed by user identity.

## Build the agent

Create the agent by describing it in your own words; Copilot Studio drafts its name, description and instructions. Add knowledge, then add your workflow as a tool so the agent can act. Test in the test chat, change instructions, and test again until answers are right.

### Canonical claims

- Copilot Studio builds agents, workflows and agent flows, and those building blocks can be combined so a workflow calls an agent or an agent calls a workflow. [ev-01, ev-02, ev-13]
- An agent starts from a plain-language description that generates its name, description and instructions, then improves through a repeated test loop. [ev-14, ev-15]

### Audience questions (to evaluate)

- Build the agent: How do integration and security boundaries map to tenant permissions and policies?
- Build the agent: Which engineering and tenant administration owners must validate prerequisites?
- Build the agent: What technical acceptance, monitoring and rollback criteria govern rollout?

### Implications to assess

- Evaluate architecture and tenant governance together using the cited facts.
- Resolve handoffs between technical leadership and tenant administration before expanding rollout.

### Speaker notes

Evidence: quickstart and agents overview. Interpretation: wiring the workflow in as a tool is the bridge from conversation to action.

## Publish the agent

Select Publish and confirm. Publishing updates every channel connected to the agent, so republish after each change. Keep the default Authenticate with Microsoft option, which uses Microsoft Entra ID for Teams and Microsoft Copilot with no manual setup.

### Canonical claims

- Publishing updates every connected channel, and agents use Microsoft Entra ID authentication for Teams and Microsoft Copilot by default. [ev-16, ev-17]

### Audience questions (to evaluate)

- Publish the agent: How do integration and security boundaries map to tenant permissions and policies?
- Publish the agent: Which engineering and tenant administration owners must validate prerequisites?
- Publish the agent: What technical acceptance, monitoring and rollback criteria govern rollout?

### Implications to assess

- Evaluate architecture and tenant governance together using the cited facts.
- Resolve handoffs between technical leadership and tenant administration before expanding rollout.

### Speaker notes

Evidence: publish fundamentals. Interpretation: one publish action fans out to all channels, so treat it as a release.

## Connect to Microsoft 365 Copilot

Open the Teams and Microsoft Copilot channel panel. Keep Make agent available in Microsoft Copilot selected, or the agent only reaches Teams. Select Add channel, then See agent in Teams and Add. In Copilot, type @, pick the agent, and ask.

### Canonical claims

- An agent reaches Microsoft 365 Copilot only after it is published and the Teams and Microsoft Copilot channel is added with Make agent available in Microsoft Copilot selected; users then invoke it with @. [ev-18, ev-19, ev-20]

### Audience questions (to evaluate)

- Connect to Microsoft 365 Copilot: How do integration and security boundaries map to tenant permissions and policies?
- Connect to Microsoft 365 Copilot: Which engineering and tenant administration owners must validate prerequisites?
- Connect to Microsoft 365 Copilot: What technical acceptance, monitoring and rollback criteria govern rollout?

### Implications to assess

- Evaluate architecture and tenant governance together using the cited facts.
- Resolve handoffs between technical leadership and tenant administration before expanding rollout.

### Speaker notes

Evidence: Teams and Microsoft Copilot channel article. Interpretation: the Microsoft Copilot checkbox is the single switch that decides whether the agent surfaces in Copilot.

## How it surfaces in Copilot

Connected agents join the Microsoft plugin registry. Share them and they appear under Shared with you in the Microsoft 365 Agent Store. Submit for admin approval to appear in Built by your org. Content updates then need only a republish. Workflows surface through the agents that call them.

### Canonical claims

- A workflow is a trigger plus at least one action, and a workflow with the When an agent calls the workflow trigger becomes a tool an agent can use. [ev-06, ev-07, ev-08]
- Distribution in Copilot runs through the Microsoft plugin registry: shared users see it under Shared with you in the Microsoft 365 Agent Store, and admin approval places it in Built by your org without re-approval for content updates. [ev-21, ev-22, ev-23, ev-24]

### Audience questions (to evaluate)

- How it surfaces in Copilot: How do integration and security boundaries map to tenant permissions and policies?
- How it surfaces in Copilot: Which engineering and tenant administration owners must validate prerequisites?
- How it surfaces in Copilot: What technical acceptance, monitoring and rollback criteria govern rollout?

### Implications to assess

- Evaluate architecture and tenant governance together using the cited facts.
- Resolve handoffs between technical leadership and tenant administration before expanding rollout.

### Speaker notes

Evidence: channel article on the plugin registry, Agent Store sections and re-approval rules. Interpretation: workflows are invisible to users directly; they surface as agent actions inside Copilot.

## Evidence and sources

- ev-01: Overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/fundamentals-what-is-copilot-studio (retrieved 2026-11-20T12:50:00.000Z)

- ev-02: Overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/fundamentals-what-is-copilot-studio (retrieved 2026-11-20T12:50:00.000Z)

- ev-03: Overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/fundamentals-what-is-copilot-studio (retrieved 2026-11-20T12:50:00.000Z)

- ev-04: Harnesses in Copilot Studio - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-05: Harnesses in Copilot Studio - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-06: Workflows overview (Microsoft Copilot) - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/workflows-experience/flows-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-07: Workflows overview (Microsoft Copilot) - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/workflows-experience/flows-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-08: Workflows overview (Microsoft Copilot) - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/workflows-experience/flows-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-09: Agent flows overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/flows-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-10: Agent flows overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/flows-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-11: Apps overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/apps-experience/apps-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-12: Apps overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/apps-experience/apps-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-13: Agents overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-overview (retrieved 2026-11-20T12:50:00.000Z)

- ev-14: Quickstart: Create and deploy an agent with the standard harness - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/fundamentals-get-started (retrieved 2026-11-20T12:50:00.000Z)

- ev-15: Quickstart: Create and deploy an agent with the standard harness - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/fundamentals-get-started (retrieved 2026-11-20T12:50:00.000Z)

- ev-16: Key concepts - Publish and deploy your agent - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-fundamentals-publish-channels (retrieved 2026-11-20T12:50:00.000Z)

- ev-17: Key concepts - Publish and deploy your agent - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-fundamentals-publish-channels (retrieved 2026-11-20T12:50:00.000Z)

- ev-18: Connect and configure an agent for Teams and Microsoft Copilot - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams (retrieved 2026-11-20T12:50:00.000Z)

- ev-19: Connect and configure an agent for Teams and Microsoft Copilot - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams (retrieved 2026-11-20T12:50:00.000Z)

- ev-20: Connect and configure an agent for Teams and Microsoft Copilot - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams (retrieved 2026-11-20T12:50:00.000Z)

- ev-21: Connect and configure an agent for Teams and Microsoft Copilot - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams (retrieved 2026-11-20T12:50:00.000Z)

- ev-22: Connect and configure an agent for Teams and Microsoft Copilot - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams (retrieved 2026-11-20T12:50:00.000Z)

- ev-23: Connect and configure an agent for Teams and Microsoft Copilot - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams (retrieved 2026-11-20T12:50:00.000Z)

- ev-24: Connect and configure an agent for Teams and Microsoft Copilot - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams (retrieved 2026-11-20T12:50:00.000Z)

Content digest: e61bf0d1cb12da328a92c9cf4c14a146eb574c10191546866ead799703ba7ceb

Domain digest: 9d0ec21651d565168374e63e9822e1320a2f0dbfc406cfb1d0d5dce8415a7d6c