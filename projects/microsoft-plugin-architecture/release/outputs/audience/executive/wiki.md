# Microsoft Plugin Architecture: reuse the core, govern each host

Audience: Executive decision-makers (general)

Standardize on skills and MCP, then govern compatibility and ownership for each host.

## Source decision

Standardize skills and MCP; govern compatibility and ownership per host.

## Audience decision focus (interpretation)

Decide the business outcome, accountable sponsor, investment boundary and evidence needed before committing.

## 1. Choose the host route

Cowork uses a Microsoft 365 app package. Declarative agents use MCP or REST API actions. GitHub Copilot uses plugin packages with portable and client-specific parts.

### Canonical claims

- Three host routes use different delivery contracts: Cowork uses Microsoft 365 app packages; declarative agents use MCP or API actions; GitHub Copilot uses plugin packages. [ev-01, ev-02, ev-04, ev-05, ev-07]
- Cowork packages skills and connectors in a standard Microsoft 365 app package. [ev-01, ev-02]
- Microsoft 365 declarative agents support MCP and REST API plugins as in-agent actions; REST API tools are defined in the plugin manifest. [ev-04, ev-05, ev-06]

### Audience questions (to evaluate)

- 1. Choose the host route: Which measurable business outcome justifies a decision now?
- 1. Choose the host route: Who owns the outcome, risk acceptance and next investment gate?
- 1. Choose the host route: What evidence would change the recommendation?

### Implications to assess

- Evaluate value, exposure and time to outcome against the cited facts.
- Separate a reversible pilot decision from a wider investment commitment.

### Speaker notes

Evidence: the three selected official sources, retrieved 2026-10-06. Decision implication: name the host and package contract for every portfolio item; do not describe these routes as interchangeable.

## 2. Reuse the core, not the wrapper

Reuse skill logic and MCP configuration where tested. Keep authentication, manifests, discovery and client-only components inside each host package.

### Canonical claims

- Skills and MCP configuration can be reusable, while manifests, discovery, authentication and client-specific components remain host-specific. [ev-03, ev-07, ev-08]

### Audience questions (to evaluate)

- 2. Reuse the core, not the wrapper: Which measurable business outcome justifies a decision now?
- 2. Reuse the core, not the wrapper: Who owns the outcome, risk acceptance and next investment gate?
- 2. Reuse the core, not the wrapper: What evidence would change the recommendation?

### Implications to assess

- Evaluate value, exposure and time to outcome against the cited facts.
- Separate a reversible pilot decision from a wider investment commitment.

### Speaker notes

Evidence: Cowork skill portability, declarative-agent MCP/API behavior, and GitHub Agent Plugins portability and legacy support. Interpretation: the reusable layer should be separated from host packaging and operations.

## 3. Preserve supported paths

REST API actions remain supported in declarative agents. Agent Plugins 1.0 adds portability, while legacy GitHub Copilot plugins continue to load.

### Canonical claims

- Microsoft 365 declarative agents support MCP and REST API plugins as in-agent actions; REST API tools are defined in the plugin manifest. [ev-04, ev-05, ev-06]
- GitHub Agent Plugins 1.0 ports skills and MCP configuration across compatible clients; client-specific components and legacy plugins remain supported. [ev-07, ev-08, ev-09]

### Audience questions (to evaluate)

- 3. Preserve supported paths: Which measurable business outcome justifies a decision now?
- 3. Preserve supported paths: Who owns the outcome, risk acceptance and next investment gate?
- 3. Preserve supported paths: What evidence would change the recommendation?

### Implications to assess

- Evaluate value, exposure and time to outcome against the cited facts.
- Separate a reversible pilot decision from a wider investment commitment.

### Speaker notes

Evidence: Microsoft Learn documents REST API plugins as declarative-agent actions; GitHub documents both Agent Plugins 1.0 and legacy Copilot plugins as supported.

## 4. Govern a small portfolio

Assign one owner per capability and service. Publish a host compatibility matrix, version each package, and add routes only when demand justifies lifecycle cost.

### Canonical claims

- Three host routes use different delivery contracts: Cowork uses Microsoft 365 app packages; declarative agents use MCP or API actions; GitHub Copilot uses plugin packages. [ev-01, ev-02, ev-04, ev-05, ev-07]
- Skills and MCP configuration can be reusable, while manifests, discovery, authentication and client-specific components remain host-specific. [ev-03, ev-07, ev-08]

### Audience questions (to evaluate)

- 4. Govern a small portfolio: Which measurable business outcome justifies a decision now?
- 4. Govern a small portfolio: Who owns the outcome, risk acceptance and next investment gate?
- 4. Govern a small portfolio: What evidence would change the recommendation?

### Implications to assess

- Evaluate value, exposure and time to outcome against the cited facts.
- Separate a reversible pilot decision from a wider investment commitment.

### Speaker notes

Proposed operating model, grounded in the documented route and compatibility boundaries. No source prescribes an enterprise org chart or ROI target.

## Evidence and sources

- ev-01: Build plugins for Copilot Cowork — https://learn.microsoft.com/en-us/microsoft-365/copilot/cowork/cowork-plugin-development (retrieved 2026-10-06T00:46:44.482Z)

- ev-02: Build plugins for Copilot Cowork — https://learn.microsoft.com/en-us/microsoft-365/copilot/cowork/cowork-plugin-development (retrieved 2026-10-06T00:46:44.482Z)

- ev-03: Build plugins for Copilot Cowork — https://learn.microsoft.com/en-us/microsoft-365/copilot/cowork/cowork-plugin-development (retrieved 2026-10-06T00:46:44.482Z)

- ev-04: MCP and API plugins for declarative agents — https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/overview-plugins (retrieved 2026-10-06T00:46:44.749Z)

- ev-05: MCP and API plugins for declarative agents — https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/overview-plugins (retrieved 2026-10-06T00:46:44.749Z)

- ev-06: MCP and API plugins for declarative agents — https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/overview-plugins (retrieved 2026-10-06T00:46:44.749Z)

- ev-07: About GitHub Copilot plugins — https://docs.github.com/en/copilot/concepts/agents/about-plugins (retrieved 2026-10-06T00:46:44.903Z)

- ev-08: About GitHub Copilot plugins — https://docs.github.com/en/copilot/concepts/agents/about-plugins (retrieved 2026-10-06T00:46:44.903Z)

- ev-09: About GitHub Copilot plugins — https://docs.github.com/en/copilot/concepts/agents/about-plugins (retrieved 2026-10-06T00:46:44.903Z)

Content digest: 74fa1882901644fe2b65e44ee07885be306a5da0468b098f1336fec8806a93b3

Domain digest: a1a966a6ace0758a5e5d6a57f2e82916912c3f9be70d17247ed7b8b1c8d49f63