# Datadog for Claude Cowork. Observability by conversation.

Audience: Platform and SRE engineers (general)

Claude can ask Datadog for logs, metrics, traces, and monitors through MCP.

## Source decision

Pilot the Datadog connector with one team, keep Datadog permissions scoped, and treat the Preview status as a rollout risk.

## Audience decision focus (interpretation)

Establish the relevant outcome, understand the evidence and agree the next informed action.

## A bridge. Not a dashboard.

Ask for the observability data instead of clicking through screens.

### Canonical claims

- The Datadog MCP Server bridges Datadog observability data to AI agents, so logs, metrics, traces, dashboards and monitors can be queried in natural language. [ev-01, ev-02]

### Audience questions (to evaluate)

- A bridge. Not a dashboard.: What does the evidence establish?
- A bridge. Not a dashboard.: Which limitations or unknowns affect the next action?
- A bridge. Not a dashboard.: Who should answer the remaining questions?

### Implications to assess

- Explain the relevance of each cited fact in accessible language.
- Keep open questions distinct from established facts.

### Speaker notes

Explain that the plugin is a bridge to Datadog data for MCP agents.

## Where it runs. Cowork and Claude Code.

Cowork uses the official connector. Claude Code uses the marketplace plugin.

### Canonical claims

- For Claude, including Claude Cowork, the official Datadog connector is the recommended path and includes MCP Apps for in-product visualizations. [ev-05]
- Claude Code installs the Datadog plugin from the official Anthropic Plugin Marketplace; the plugin bundles the MCP Server with skills and auto-updates. [ev-06]

### Audience questions (to evaluate)

- Where it runs. Cowork and Claude Code.: What does the evidence establish?
- Where it runs. Cowork and Claude Code.: Which limitations or unknowns affect the next action?
- Where it runs. Cowork and Claude Code.: Who should answer the remaining questions?

### Implications to assess

- Explain the relevance of each cited fact in accessible language.
- Keep open questions distinct from established facts.

### Speaker notes

Show the path from Datadog data to the team through the connector or plugin.

## Set up. Pick a site, sign in.

Sign in with OAuth and remove older manual servers first.

### Canonical claims

- Setup asks you to choose a Datadog site and sign in with OAuth in the browser; API and application keys are a supported alternative. [ev-07, ev-08]
- Remove any separately registered Datadog MCP server or custom connector first to avoid conflicts. [ev-14, ev-15]

### Audience questions (to evaluate)

- Set up. Pick a site, sign in.: What does the evidence establish?
- Set up. Pick a site, sign in.: Which limitations or unknowns affect the next action?
- Set up. Pick a site, sign in.: Who should answer the remaining questions?

### Implications to assess

- Explain the relevance of each cited fact in accessible language.
- Keep open questions distinct from established facts.

### Speaker notes

Walk through the guided setup and the conflict warning.

## Access. Your permissions still apply.

Datadog permissions still apply. Credentials are not sent to the model.

### Canonical claims

- You need Datadog permissions for the resources you query, and the plugin states that no Datadog credentials are sent to the AI model provider. [ev-10, ev-09]

### Audience questions (to evaluate)

- Access. Your permissions still apply.: What does the evidence establish?
- Access. Your permissions still apply.: Which limitations or unknowns affect the next action?
- Access. Your permissions still apply.: Who should answer the remaining questions?

### Implications to assess

- Explain the relevance of each cited fact in accessible language.
- Keep open questions distinct from established facts.

### Speaker notes

Stress that the plugin does not widen access.

## Control. Choose the toolsets.

Enable only the toolsets the team needs.

### Canonical claims

- Groups of MCP tools can be enabled or disabled with the toolsets command. [ev-11]

### Audience questions (to evaluate)

- Control. Choose the toolsets.: What does the evidence establish?
- Control. Choose the toolsets.: Which limitations or unknowns affect the next action?
- Control. Choose the toolsets.: Who should answer the remaining questions?

### Implications to assess

- Explain the relevance of each cited fact in accessible language.
- Keep open questions distinct from established facts.

### Speaker notes

Recommend starting with one narrow toolset.

## Risk. Preview, compliance, site limits.

It is in preview. You own compliance, and government sites are unsupported.

### Canonical claims

- The Datadog plugin and its marketplace listing are in Preview. [ev-03, ev-04]
- The Datadog MCP Server is HIPAA-eligible, customers remain responsible for the compliance of the AI tools they connect, and the server is not supported on the Datadog government sites. [ev-12, ev-13]

### Audience questions (to evaluate)

- Risk. Preview, compliance, site limits.: What does the evidence establish?
- Risk. Preview, compliance, site limits.: Which limitations or unknowns affect the next action?
- Risk. Preview, compliance, site limits.: Who should answer the remaining questions?

### Implications to assess

- Explain the relevance of each cited fact in accessible language.
- Keep open questions distinct from established facts.

### Speaker notes

Close with the pilot recommendation and the preview caveat.

## Evidence and sources

- ev-01: Datadog MCP Server — https://docs.datadoghq.com/mcp_server/ (retrieved 2026-09-29T17:00:00Z)

- ev-02: Datadog Claude Code Plugin — https://github.com/datadog-labs/claude-code-plugin (retrieved 2026-09-29T17:00:00Z)

- ev-03: Datadog Claude Code Plugin — https://github.com/datadog-labs/claude-code-plugin (retrieved 2026-09-29T17:00:00Z)

- ev-04: Datadog | Claude by Anthropic — https://claude.com/marketplace/plugins/datadog (retrieved 2026-09-29T17:00:00Z)

- ev-05: Set Up the Datadog MCP Server — https://docs.datadoghq.com/mcp_server/setup/ (retrieved 2026-09-29T17:00:00Z)

- ev-06: Set Up the Datadog MCP Server — https://docs.datadoghq.com/mcp_server/setup/ (retrieved 2026-09-29T17:00:00Z)

- ev-07: Set Up the Datadog MCP Server — https://docs.datadoghq.com/mcp_server/setup/ (retrieved 2026-09-29T17:00:00Z)

- ev-08: Datadog Claude Code Plugin — https://github.com/datadog-labs/claude-code-plugin (retrieved 2026-09-29T17:00:00Z)

- ev-09: Datadog Claude Code Plugin — https://github.com/datadog-labs/claude-code-plugin (retrieved 2026-09-29T17:00:00Z)

- ev-10: Set Up the Datadog MCP Server — https://docs.datadoghq.com/mcp_server/setup/ (retrieved 2026-09-29T17:00:00Z)

- ev-11: Datadog Claude Code Plugin — https://github.com/datadog-labs/claude-code-plugin (retrieved 2026-09-29T17:00:00Z)

- ev-12: Datadog MCP Server — https://docs.datadoghq.com/mcp_server/ (retrieved 2026-09-29T17:00:00Z)

- ev-13: Set Up the Datadog MCP Server — https://docs.datadoghq.com/mcp_server/setup/ (retrieved 2026-09-29T17:00:00Z)

- ev-14: Datadog Claude Code Plugin — https://github.com/datadog-labs/claude-code-plugin (retrieved 2026-09-29T17:00:00Z)

- ev-15: Set Up the Datadog MCP Server — https://docs.datadoghq.com/mcp_server/setup/ (retrieved 2026-09-29T17:00:00Z)

Content digest: 67939a86f721d52ff3a10dd69600014091803e0d2cde8b46b5a81dd031bcab58

Domain digest: 15cb57f4386a6294f75f076dcc5b4917e89bcd3b26a822d8f1507998a7c71a9d