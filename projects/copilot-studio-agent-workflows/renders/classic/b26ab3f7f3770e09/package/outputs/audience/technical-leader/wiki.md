# Copilot Studio agent workflows: flows, agents and MCP

Audience: Makers and solution architects (general)

Bottom line: let agent flows carry the predictable steps, let generative orchestration route the judgment calls, and add child agents, connected agents and MCP tools only where they earn their place.

## Source decision

Build with agent flows for the deterministic spine and add agents only where judgment is needed.

## Audience decision focus (interpretation)

Decide architectural fit, integration boundaries, technical validation and the engineering owner of the next gate.

## 1. Agents and workflows, one studio

Copilot Studio now builds agents and workflows side by side. An agent flow starts from a trigger, runs at least one action, and can run prompts, call agents and pause for human review.

### Canonical claims

- Copilot Studio puts agents and workflows in one studio; agent flows start from a trigger, run actions, and can run prompts, call agents and include human review. [ev-01, ev-02, ev-03, ev-04]

### Audience questions (to evaluate)

- 1. Agents and workflows, one studio: What architecture and integration assumptions need validation?
- 1. Agents and workflows, one studio: Which dependencies, failure modes and security boundaries affect adoption?
- 1. Agents and workflows, one studio: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Evidence: Microsoft Learn overview and agent flows overview, November 2026. Interpretation: treat flows as the deterministic spine an agent can call.

## 2. Generative orchestration routes the work

With generative orchestration the agent picks the best tools, knowledge, topics and other agents for each request or event. Admins can hold an environment to classic, trigger-phrase orchestration.

### Canonical claims

- Generative orchestration chooses tools, knowledge, topics and other agents for a request or event trigger, and admins can restrict an environment to classic orchestration. [ev-05, ev-06]

### Audience questions (to evaluate)

- 2. Generative orchestration routes the work: What architecture and integration assumptions need validation?
- 2. Generative orchestration routes the work: Which dependencies, failure modes and security boundaries affect adoption?
- 2. Generative orchestration routes the work: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Evidence: orchestration article updated November 2026. Interpretation: descriptions of tools and agents become routing metadata, so write them carefully.

## 3. Child and connected agents

Agents can hand work to each other. Child agents are lightweight agents inside the main agent; connected agents live outside it. Multi-agent orchestration is powerful, but only worth it when one agent is not enough.

### Canonical claims

- Agents can hand off to each other; child agents are lightweight agents inside the main agent, and multi-agent orchestration is a design choice, not a default. [ev-07, ev-08, ev-09]

### Audience questions (to evaluate)

- 3. Child and connected agents: What architecture and integration assumptions need validation?
- 3. Child and connected agents: Which dependencies, failure modes and security boundaries affect adoption?
- 3. Child and connected agents: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Evidence: Add other agents overview, updated November 18 2026. Interpretation: default to child agents for single intents; connect separate agents when ownership or lifecycle differs.

## 4. MCP keeps tools current

Connect an MCP server and every tool and resource it publishes shows up in Copilot Studio, and stays current as the server changes. External servers are on you: connect only the ones you trust.

### Canonical claims

- MCP servers publish tools and resources that Copilot Studio picks up and keeps current, and the maker is responsible for trusting external servers. [ev-10, ev-11, ev-12]

### Audience questions (to evaluate)

- 4. MCP keeps tools current: What architecture and integration assumptions need validation?
- 4. MCP keeps tools current: Which dependencies, failure modes and security boundaries affect adoption?
- 4. MCP keeps tools current: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Evidence: MCP article updated November 20 2026. Interpretation: an MCP server is a supply chain; review it like one.

## 5. Raybot: the pattern, built

Raybot is a Ray expert agent built in the new Coral runtime on Claude Sonnet 4.6, entirely through Playwright MCP. Its tools include agent workflows, and its audit maps the new Workflows designer.

### Canonical claims

- The Raybot build shows the pattern end to end: a Coral-runtime agent on Claude Sonnet 4.6, built through Playwright MCP, with agent workflows in its tools and an audit of the new Workflows designer. [ev-13, ev-14, ev-15, ev-16]

### Audience questions (to evaluate)

- 5. Raybot: the pattern, built: What architecture and integration assumptions need validation?
- 5. Raybot: the pattern, built: Which dependencies, failure modes and security boundaries affect adoption?
- 5. Raybot: the pattern, built: What evidence and acceptance criteria will demonstrate technical fit?

### Implications to assess

- Assess interoperability, reliability and operational dependencies using the cited facts.
- Identify technical unknowns before selecting an implementation path.

### Speaker notes

Evidence: DarbotLM raybot README and runbook at d18c852. Interpretation: a working reference build for the workflow-plus-agents pattern, from a dev environment.

## Evidence and sources

- ev-01: Overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/fundamentals-what-is-copilot-studio (retrieved 2026-11-20T12:36:25.624Z)

- ev-02: Overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/fundamentals-what-is-copilot-studio (retrieved 2026-11-20T12:36:25.624Z)

- ev-03: Agent flows overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/flows-overview (retrieved 2026-11-20T12:36:25.624Z)

- ev-04: Agent flows overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/flows-overview (retrieved 2026-11-20T12:36:25.624Z)

- ev-05: Orchestrate agent behavior with generative AI - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/advanced-generative-actions (retrieved 2026-11-20T12:36:25.624Z)

- ev-06: Orchestrate agent behavior with generative AI - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/advanced-generative-actions (retrieved 2026-11-20T12:36:25.624Z)

- ev-07: Add other agents overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-add-other-agents (retrieved 2026-11-20T12:36:25.624Z)

- ev-08: Add other agents overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-add-other-agents (retrieved 2026-11-20T12:36:25.624Z)

- ev-09: Add other agents overview - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-add-other-agents (retrieved 2026-11-20T12:36:25.624Z)

- ev-10: Extend your agent with Model Context Protocol - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-mcp (retrieved 2026-11-20T12:36:25.624Z)

- ev-11: Extend your agent with Model Context Protocol - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-mcp (retrieved 2026-11-20T12:36:25.624Z)

- ev-12: Extend your agent with Model Context Protocol - Microsoft Copilot Studio — https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-mcp (retrieved 2026-11-20T12:36:25.624Z)

- ev-13: Raybot README.md (Copilot Studio Coral build runbook) — https://github.com/DarbotLM/raybot/blob/d18c8523816c8205b409104a88ba1eb53504a6bf/README.md (retrieved 2026-11-20T12:36:25.624Z)

- ev-14: Raybot README.md (Copilot Studio Coral build runbook) — https://github.com/DarbotLM/raybot/blob/d18c8523816c8205b409104a88ba1eb53504a6bf/README.md (retrieved 2026-11-20T12:36:25.624Z)

- ev-15: Raybot RUNBOOK.md (Copilot Studio Coral build runbook) — https://github.com/DarbotLM/raybot/blob/d18c8523816c8205b409104a88ba1eb53504a6bf/RUNBOOK.md (retrieved 2026-11-20T12:36:25.624Z)

- ev-16: Raybot RUNBOOK.md (Copilot Studio Coral build runbook) — https://github.com/DarbotLM/raybot/blob/d18c8523816c8205b409104a88ba1eb53504a6bf/RUNBOOK.md (retrieved 2026-11-20T12:36:25.624Z)

Content digest: 04afd34ae617b810dd7f739a5dd95f5e2c87baf1b4c3e173ef5137b41caa4c61

Domain digest: 6e022cfd2d652b58006b886cdd9835f8c4d49aff6b7c2b9c5966f2264fbfba2b