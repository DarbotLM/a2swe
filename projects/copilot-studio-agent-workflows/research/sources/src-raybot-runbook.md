# Raybot Build Runbook — Copilot Studio (Coral runtime)

End-to-end creation of the **Raybot** agent (an expert on **Ray** and **Ray clusters**, grounded on
[docs.ray.io](https://docs.ray.io)) in Microsoft Copilot Studio's new runtime (codename **Coral**),
built entirely via **Playwright MCP** browser automation. Every step records the MCP command(s) /
`data-testid`s used and the screenshot captured.

| | |
|---|---|
| **Environment** | Cypherdyne (default) — `Default-6b104499-c49f-45dc-b3a2-df95efd6eeb4` |
| **Signed in as** | Darbot (`darbot@timelarp.com`) |
| **Agent ID** | `4de4ada9-ad61-4c22-a0d0-a0bd1c189f4e` |
| **Model** | Claude Sonnet 4.6 |
| **Tool surface** | `playwright-browser_*` MCP · `filesystem` MCP · Azure CLI (Foundry IQ only) |
| **Screenshots** | `screenshots/` — semantic, phase-ordered `NN_<phase>_<surface>_<detail>.png` (see `screenshot-map.md`) |
| **Method** | UI-only, screenshot-after-each-action, self-reflection between steps |

## Companion: Coral ground-truth UI audit (`coral-schema/`)

A full DOM-audit of **16 Coral surfaces / 1,627 elements / 177 unique testids** accompanies this
runbook. It is the schema-mapping reference for the Coral runtime.

| Artifact | What it is |
|---|---|
| **`coral-schema/coral-ui-audit.html`** | Self-contained interactive report — searchable element table, API map (semantic IDs + confidence), screenshot gallery. **Start here.** |
| `coral-schema/naming-schema.md` | UI naming `coral.<area>.<surface>.<component>[.<state>]` + alignment with the official API model `{namespace}:{surface}:{group}:{operation}`. |
| `coral-schema/schema-validation.md` / `.json` | Coverage, label gaps, duplicate/shared testids, per-surface counts, confidence model. |
| `coral-schema/api-schema-map.json` | **Observed** backend API surface (611 functional requests) with official `semanticId` + `confidence` + ground-truth reconciliation. |
| `coral-schema/tab-audit-log.json` | Live designer-tab state log (Build/Preview/Evaluate/Monitor) re-captured 2026-06-07; no drift. |
| `coral-schema/ui-elements-dump.json` | Raw per-surface element dump (ground truth). |
| `coral-schema/surfaces/*.json` | Per-surface harness output (one file per surface). |
| `screenshot-map.md` | Old→new screenshot manifest (41 curated + 35 superseded). |

> **Honesty note (applies throughout).** In the audit, `isInteractive` is computed
> (native-control / href / role / tabindex / contenteditable), **independent** of whether an element
> carries a `data-testid`. `derivedLabel` is a heuristic (source in `labelSource`), not a strict
> accessible-name computation. The API map is **observed** network activity (live captured =
> `CONFIRMED`), reconciled against — but not replaced by — the published ground-truth corpus.

## Ground-truth reconciliation

This runbook + audit were cross-checked against the authoritative Copilot Studio / Agent Studio API
corpus at `E:\copilotstudio-api` and the `agent-studio-cli` kit. Adopted from it:

- **Official API ID format** `{namespace}:{surface}:{group}:{operation}` (namespaces `cs` Copilot
  Studio platform · `as` local kit · `ac` cards · `lt` tiles; surfaces `cs:dv` Dataverse · `cs:bm`
  Bot Management/Island Gateway · `cs:env` · `cs:bap` · `cs:runtime` · `cs:graph`). Every endpoint in
  `api-schema-map.json` now carries a `semanticId`.
- **Confidence model** `CONFIRMED` / `SOURCE-INSPECTED` / `UNCONFIRMED`. This audit (UI + API + tab
  log) is **CONFIRMED** — all live-captured.
- **Corroborated:** Island Gateway host `powervamg.{region}.gateway.prod.island.powerapps.com`, eval
  v2 path `…/makerevaluations/queries/generate?ApplyV2Migration=true`, Dataverse
  `POST /api/data/v9.2/bots` + `PvaProvision` create model, and the `channels/msteams/app/status` 500
  ↔ ACP-consent tenant gate — all match observed behavior.

> The API corpus is used **for validation only**. Every numbered step below stays **simple browser
> automation** (`playwright-browser_*`) — the runbook does not require direct API calls.

---

# Phase 1 — Build the agent

## Step 1 — Create & name the agent
**MCP:** `playwright-browser_navigate` (Copilot Studio home) → dismiss "What's new" → click
`suggestion-agent` (lands on the unified Build designer) → click the name textbox →
`Ctrl+A` → type `Raybot`.
**Screenshot:** `screenshots/01_build_agent_create.png`

## Step 2 — Author instructions
**MCP:** click the **Agent instructions** textbox → `playwright-browser_type` the full Ray-expert
prompt (ROLE AND GOAL / SCOPE / RESPONSE STYLE / BEHAVIOR — Ray Core, Data, Train, Tune, Serve,
RLlib + cluster topics: head/worker, autoscaling, KubeRay, Dashboard, placement groups).
**Screenshot:** `screenshots/02_build_instructions.png`

## Step 3 — First save
**MCP:** click `agent-command-bar.save-button`. Agent ID `4de4ada9-…` is assigned here.
Publish / Share / Evaluate enable **only after first save**.
**Screenshot:** `screenshots/03_build_saved.png`

## Step 4 — Custom Build-tab icon
**MCP:** `create` (SVG) → `playwright-browser_run_code` (render SVG in a new tab) →
`playwright-browser_take_screenshot` (PNG) → open `Edit agent icon` → **Upload** tab
(`agent-icon-button`) → `playwright-browser_file_upload`.
- **Design:** friendly bot head centered in a 6-node Ray-cluster topology, Ray-blue gradient.
- **Icon schema:** **PNG only, max 100 KB.** A 512 px render = 195.8 KB (**rejected**) → re-rendered at
  **256 px = 53.8 KB** (**accepted**). Apply → Save → Publish.
- **Files:** `raybot-logo.svg`, `raybot-logo.png` (512), `raybot-logo-256.png` (uploaded).
- CONFIRMED: The Build-tab icon has **no admin gate** (unlike the Teams app-package icon — see Phase 6).
**Screenshot:** `screenshots/04_build_canvas_final.png`

---

# Phase 2 — Right-rail configuration (field schema)

The right "Agent configuration" rail (`coral.panel.build.*`) holds Model, Microsoft IQ, Skills,
Tools, Knowledge, Connected agents, and Memory. Each is an **add** entry button plus a chip toolbar
of added items.

## Step 5 — Knowledge (docs.ray.io)
**MCP:** add button `dv-knowledge-add-button`; public-website card `knowledge-card-publicWebsite`;
URL textbox → `https://docs.ray.io`.
- **Featured tab:** Public websites, SharePoint, OneDrive for Business, File upload.
- **Advanced tab:** needs the *Show unavailable* filter to reveal connectors (Confluence, Azure
  DevOps Work Items, Jira — all "Microsoft Graph only"/disabled in this tenant).
**Screenshots:** `05_knowledge_add-dialog.png` · `06_knowledge_url-entered.png` ·
`07_knowledge_advanced.png` · `08_knowledge_attached.png`

## Step 6 — Tools (all four tabs + Add)
**MCP:** add button `agent-side-panel.tools.add-button`. The Add-tool dialog has four tabs plus an
**Add** (custom) menu:

| Tab | Contents |
|---|---|
| **Featured** | Office 365, Teams, SharePoint, … |
| **MCP** | Work IQ (Mail/Teams/Calendar/SharePoint/OneDrive), Dataverse, Foundry IQ, Azure Data Explorer, D365, ICM, M365 Admin |
| **Connectors** | full Power Platform connector library |
| **Workflows** | M365 Copilot, Agent workflows |
| **Add (custom)** | menu → new MCP server / connector form |

**Screenshots:** `09_tools_featured.png` · `10_tools_mcp.png` · `11_tools_connectors.png` ·
`12_tools_workflows.png` · `13_tools_add-menu.png` · `14_tools_add-mcp-server-form.png`

## Step 7 — Skill (ray-cluster-troubleshooter)
**MCP:** add `agent-side-panel.skills.add-button` → `skill-editor-entry-mode-blank` →
`skill-editor-dialog-create`.
- **Field schema:** `skill-name-input` (INPUT, maxLen 64), `skill-description-input` (TEXTAREA,
  maxLen 1024), `skill-instructions-input` (TEXTAREA, markdown).
- WARNING: Playwright `type`/`fill` **jumbles adjacent React fields** — use `browser_evaluate` native value
  setter for multi-field forms.
**Screenshots:** `15_skills_add-dialog.png` · `16_skills_form.png` · `17_skills_created.png`

## Step 8 — Connected agents & Memory
- **Connected agents** — add `agent-side-panel.connected-agents.add-button`. *"Only published agents
  can be connected."* (`23_connected_add-dialog.png`)
- **Memory** — toggle `agent-side-panel.memory.toggle` → **Enabled.** (`24_memory_enabled.png`)

---

# Phase 3 — Microsoft IQ (Foundry IQ retrieval)

**Goal:** attach a Foundry IQ knowledge base so the agent uses agentic retrieval (query planning +
answer synthesis) over docs.ray.io. The Add-Microsoft-IQ dialog (`agent-iq-add-button`) offers a
single option: **Foundry IQ (Preview)**. (`18_iq_add-dialog.png`)

## Step 9a — Provision Azure AI Search (Azure CLI)
```powershell
az account set --subscription 88dc9c38-361e-4516-9072-ae9504620c0f   # MSFT_funded (Cypherdyne)
az search service create --name darbotlm --resource-group rg-DarbotLM --sku basic --location centralus
az search admin-key show --service-name darbotlm --resource-group rg-DarbotLM --query primaryKey -o tsv
```
WARNING: **Foundry IQ requires Basic tier or higher.** A Free-tier service's knowledge bases are **not**
surfaced by the Copilot Studio picker ("No knowledge bases found"). This was the key blocker.

## Step 9b — Build the knowledge base (Search REST API `2025-11-01-preview`)
The `/knowledgeBases` endpoint exists **only** on `2025-11-01-preview`.
```powershell
$svc="https://darbotlm.search.windows.net"; $ver="2025-11-01-preview"
$hdr=@{ "api-key"=$searchKey; "Content-Type"="application/json" }
# 1) web knowledge source (kind=web needs no params)
PUT $svc/knowledgeSources/ray-docs-web?api-version=$ver   body: { name:"ray-docs-web", kind:"web" }
# 2) knowledge base — web source REQUIRES outputMode=answerSynthesis + an Azure OpenAI query-planning model
PUT $svc/knowledgeBases/raybot-kb?api-version=$ver   body: {
  name:"raybot-kb", knowledgeSources:[{name:"ray-docs-web"}],
  outputMode:"answerSynthesis", retrievalReasoningEffort:{kind:"low"}, answerInstructions:"…",
  models:[{ kind:"azureOpenAI", azureOpenAIParameters:{
    resourceUri:"https://darbotlm-resource.openai.azure.com/", deploymentId:"gpt-4.1",
    apiKey:$aoaiKey, modelName:"gpt-4.1" }}]
}
```
Verified via `POST $svc/knowledgeBases/raybot-kb/retrieve` — returns query-planning + web-search +
answerSynthesis activity with web references.

## Step 9c — Attach in Copilot Studio
**MCP:** `agent-iq-add-button` → `agent-iq-foundry-add-button` → connection form
(connector `azureaisearchfoundryiq`): **Search Service Endpoint** + **API Key** (use the
`browser_evaluate` native value setter — fields jumble with `type`/`fill`) → **Create** → **Next** →
"Select a knowledge base" (Dataverse action `AzureFoundryIQKnowledgeBases`) → check **raybot-kb** →
**Add to agent** → Save → Publish.
**Screenshots:** `19_iq_foundry-connection.png` · `20_iq_select-kb.png` · `21_iq_attached.png`

## Step 9d — Verify in Preview
Asked *"Explain Ray object spilling…"* → trace showed **raybot-kb** invoked → "Searched knowledge" →
grounded answer with a **Citations** panel (Object Spilling / Memory Management — Ray 2.55.1).
**Screenshot:** `22_iq_verified-preview.png`

**Resources created:** `darbotlm` (Basic, Central US) · knowledge source `ray-docs-web` · KB
`raybot-kb` · model `gpt-4.1` on `darbotlm-resource`. (`raybot-foundryiq-search`, Free/Australia East,
was built first — KB works but is not surfaced due to tier.)

---

# Phase 4 — Settings (schema reference)

**Open:** `agent-command-bar.overflow-trigger` (More options ⋯) → `agent-command-bar.overflow-settings`
→ **Agent settings** dialog. Banner on every tab: *"Changes to settings take effect after you save
and publish the agent"* — settings are **draft until Save + Publish**. Close:
`agent-settings-dialog.close-button`. Four tabs: `agent-settings-tab-agent-details` /
`-ai-behavior` / `-safety-access` / `-greeting-prompts`.

## Step 10 — Agent details (read-only identity) — `25_settings_agent-details.png`
Set at first save; **cannot be changed**. Each field has a copy button.

| Field | Control | Value (Raybot) |
|---|---|---|
| Schema name | textbox (read-only) | `Default_Raybot_vyN1Rz` |
| Solution | textbox (read-only) | `Common Data Services Default Solution` |
| Primary language | textbox (read-only) | `English` |

## Step 11 — AI & behavior — `26_settings_ai-behavior.png` · `27_settings_moderation-options.png`
- **Orchestration → "Allow other agents to connect"** — switch, **ON**.
- **Safety → "Moderation level"** — combobox `agent-settings-field-moderationLevel` = **Medium**.
  Options (low→high strictness): Minimum, Low, Medium, High, Maximum.

## Step 12 — Safety & access — `28_settings_safety-access.png` · `29_settings_authentication-options.png` · `30_settings_web-channel-security.png`
- **Authentication** — combobox `agent-settings-field-authenticationMode` = **Authenticate with
  Microsoft**. Options: No authentication | Authenticate with Microsoft.
- **Web channel security** — drill-in `agent-settings-web-channel-security-drill-in`
  (back: `…-header-back`): Secrets 1/2 (Show / Regenerate / Copy).
  WARNING: **"Require secured access"** — *enabling renders the Demo website unavailable* — **do NOT enable**
  while using Demo/Preview. (Panel showed *"Could not load…"* — a transient server error consistent
  with the other channel-side 500s; not changed.)
- **User feedback** — switch `agent-settings-field-userFeedback` = **OFF**. **Feedback disclaimer**
  textbox is disabled until feedback is ON.

## Step 13 — Greeting & prompts — `31_settings_greeting-prompts.png`
- **Greeting message** — textbox, empty (placeholder *"Hello! How can I help you today?"*). **Not set.**
- **Suggested prompts** — empty, with **"Add a suggested prompt"** button. **None configured.**

**Audit takeaways:** identity is locked; Moderation **Medium** + **Authenticate with Microsoft** are
sane defaults. **Gaps worth filling:** no greeting, no suggested prompts, feedback OFF — none block
function, but a greeting + 3–4 prompts would materially improve first-run UX.

---

# Phase 5 — Publish, Preview, Evaluate, Monitor

## Step 14 — Publish (inline)
**MCP:** `agent-command-bar.publish-button`. **Coral publishes INLINE — there is no confirmation
dialog.** The toolbar button shows *"Publishing…"* then returns to *"Publish"*. (API pattern:
`POST …/publishv2-operations` then long-poll `GET …/publishv2-operations`.)
**Screenshots:** `32_publish_inline.png` · `33_publish_published-state.png`

## Step 15 — Preview (live test)
**MCP:** type into `chat-input-textarea` (Enter to submit). Test Q (KubeRay RayCluster manifest) →
grounded answer with **4 docs.ray.io citations**, code blocks, Key Points. Controls: **New chat**,
**End user preview** toggle.
**Screenshot:** `34_preview_chat.png`

## Step 16 — Evaluate (CSV import + run)
**Flow:** Evaluate tab → create test set → **CSV** downloads `EvalConversationTemplate.csv`
(schema `conversationNumber,question,response`) → authored `raybot-evalset.csv` (6 Ray Q&A) →
uploaded → saved as test set **"Ray Knowledge Eval - 6Q"** → ran (Current/draft), ~31 s, 6/6 cases.
**Data-source options:** Upload CSV (max 5 MB) · Quick conversation set (auto-generates 10) · Write
your own. Conversation editor: **max 6 Q-A pairs** per conversation; Reference is optional (maxLen
1000). Test method **General quality**; Agent version **Current draft** | Published.

FAILED: **Score 0% (all 6 Fail).** In the **Evaluate runtime** the draft agent returned the system
fallback for every question — generative orchestration + Microsoft IQ were **not invoked** (unlike
Preview). Running against **Published** 500s; only **Current/draft** executes. **Conclusion: this is
an eval-runtime limitation, not an agent-quality result** — the same questions ground perfectly with
citations in Preview (Step 9d/15). `raybot-evalset.csv` is re-runnable.
**Screenshots:** `35_evaluate_test-set.png` · `36_evaluate_csv-imported.png` · `37_evaluate_results.png`

## Step 17 — Monitor (analytics) — `38_monitor_dashboard.png`
**MCP:** Monitor tab (`/analytics`), time-range 6/1–6/7. **Performance:** AI Summary (failed to
load — *"Something went wrong"*), Overview (Conversation sessions / Engagement % / Total reactions /
Average DAU — all 0), Savings (opt-in), Reactions. **Capabilities:** Knowledge source use, Tool use.
WARNING: **Download Sessions** disabled — *"You don't have permission to download sessions"* (maker-role gap).

---

# Phase 6 — Teams / M365 distribution — **BLOCKED (tenant-admin)**

## Step 18 — Publish to Teams + M365 channel
**MCP / testids:** `agent-command-bar.publish-button` → **Publish agent** dialog → channel list
**Teams + Microsoft 365** checkbox + **Make agent available in Microsoft 365 Copilot** →
`agent-publish-dialog-confirm`. The dialog reports **"Channel enabled."**

WARNING: **Silent server-side failure on every publish:**
`GET …/api/botmanagement/v1/channels/msteams/app/status` returns **HTTP 500**. The maker UI still
says "Channel enabled," but the Teams app package is **not** registering in the tenant catalog.

## Step 19 — Teams app icon + scopes — `39_teams_icon-uploaded.png` · `40_teams_publish-acp-blocked.png`
**Correct UI sequence:** Publish to refresh the channel (Edit details is gated with *"Save and
publish your agent to do this action"* until then) → **Agent published** dialog →
`channel-subscription-edit-details-btn` (**Edit details**) → `edit-details-change-icon-btn` →
upload `raybot-icon-teams-white.png` (4.3 KB, this **enabled Save**) → check `edit-details-scope-team`
(*Users can add this agent to a team*) + `edit-details-scope-groupchat` (*Use this agent for group
and meeting chats*) → `edit-details-save-btn`.

FAILED: **Save rejected server-side.** Banner: *"Couldn't save details — The Teams channel must be enabled
to use this feature."* Network: `PUT …/channels/msteams/…?…&isConsentProvidedToChangeACPToAny=false`.

**Root cause (hard blocker, not a maker-UI mistake):** the tenant **App Customization Policy (ACP)**
consent has not been granted (`isConsentProvidedToChangeACPToAny=false`); combined with the
`msteams/app/status` **HTTP 500**, the channel never fully provisions. **Requires a Teams/M365 tenant
admin.** (The Build-tab agent icon, Step 4, has no ACP gate and published fine — these are two
different assets with two different gates.)

## Step 20 — Validate in Teams — `41_teams_search-no-result.png`
- Reliable load path: `https://teams.microsoft.com/v2/` (classic deeplinks are dead).
- Top search finds messages/files/people only, not apps. Apps **Store** search for "Raybot" returned
  only fuzzy public bots. **Apps → "Built for your org"** (`store-provider-app:co:tenantapps`) lists
  only MeetingAssist and NanoBot. **Raybot is NOT in the tenant catalog.**

**Conclusion:** Raybot's Teams package never registered (same root cause as Step 18/19). Not
installable/searchable in Teams. **Requires tenant-admin action.** Preview works perfectly; the
Build-tab logo is published; the maker UI shows the channel "enabled" but it is not catalog-registered.

---

# Phase 7 — Workflow designer & runtime analytics (2026-06-17 re-audit)

A follow-up audit in **Copilot-DYdev25** (`bbf34eea-8ed1-e502-a74c-6a7b21a8b002`, signed in as
`dayour@microsoft.com`) captured the **new Workflows designer** and the renamed runtime analytics
surface. All 26 captures are annotated in `captures-2026-06-17/annotated/` and surfaced in the audit
HTML gallery (phases **workflow** / **evaluate** / **runtime**).

## Step 21 — Monitor is renamed **Analytics** in the new agent workspace
In the new Coral **agent workspace** (top nav: Overview · Knowledge · Tools · Agents · Topics ·
Activity · Evaluation · **Analytics** · Channels), the runtime tab is **Analytics**, route
`/bots/{botId}/analytics/summary`. The legacy `/bots/{botId}/monitor` route **bounces back to
`/overview`**. The in-canvas designer still exposes a **Monitor** tab (Build/Preview/Evaluate/Monitor)
with the older card layout — so both names coexist depending on entry point.

| Surface | Route | Layout |
|---|---|---|
| Agent workspace | `/bots/{id}/analytics/summary` | Summary · Overview · Billing · Savings · Effectiveness (`25`/`26`) |
| In-canvas designer | Monitor tab | Summary · Overview · Reactions · Capabilities (`06`) |

**Analytics cards (zero-traffic state):** Summary (*"Not enough traffic to generate AI Summary"*);
Overview (Conversation sessions / Total reactions / Engagement % / Average DAU — all 0; **See active
users**); Billing (Copilot credits 0; **See billing**); Savings (**Calculate savings**); Effectiveness
→ **Conversation outcomes** chart (table/bar toggle, See sessions / See details); date-range selector
(default *Last 7 days*); **Custom metrics** + **Download Sessions**; right-side **Test your agent** panel.
**Screenshots:** `25-analytics-askhr-summary.png` · `26-analytics-askhr-effectiveness.png` ·
`06-monitor-empty-powerassist.png`

> WARNING: **Populated metrics unavailable in dev.** Every published agent in DYdev25 shows *"Not enough
> traffic"* — there is **zero real end-user traffic**. The captures document the full metric layout, not
> live numbers. Treat populated analytics as out of reach without production traffic.

## Step 22 — Evaluate flow (new-experience recap)
**Data source** → CSV upload (max 5 MB) · **Quick conversation set** (auto-generates 10 from the
agent's description/instructions/topics) · *Write your own*. → **Review test cases** (each shows Total
messages) with a **Configure test set** panel (Name, **Test method = General quality**, **User
profile → Manage** = pick an authenticated account so tool-using agents test with real connections) →
**Evaluate**. A run shows an **Evaluation summary** panel (Duration, Test cases, Test Set, Data type,
User profile, Tested by) while *"Preparing test cases…"*.
**Screenshots:** `02-evaluate-empty-datasource.png` · `03-evaluate-testcases-generated.png` ·
`04-evaluate-manage-profile.png` · `05-evaluate-running.png`

> WARNING: **Runs hang on IQ/tool agents.** Evaluations against agents that use Microsoft IQ / tools sit in
> **Running** indefinitely (`07-evaluate-stuck-running.png`) — consistent with the Phase 5 eval-runtime
> gap. Do **not** block on eval completion for these agents.

## Step 23 — Workflows designer (new experience)
**Entry:** left rail **Flows** icon → **Workflows** list (`08-workflows-landing-empty.png`,
*0 items*, **New Workflow** split button) → **Create your first workflow** → canvas opens at
`/flows/new/canvas` with a single **Start** node = **Manual trigger** by default
(`09-workflow-manual-trigger-canvas.png`). Designer module `s01-workflow-designer/22.19.1`.

- **Trigger types** (Start node config dropdown): **Manual** (run on demand) · **Recurrence** (schedule)
  · **Connector** (external service) · **When a HTTP request is received**.
  (`10-workflow-trigger-types.png`)
- **Add a step** opens a centered **Add** dialog with **Featured** (Favorites: Variable/Connector/
  Function + Actions grid) and **Connectors** tabs + search.
  (`11-workflow-add-action-catalog.png`)

### The 13 quick-add node types
Left **Add** palette shows 10 (Agent, Classify, M365 Copilot, Human review, Connector, Function,
Variable, If/Else, Loop, Note); the Add dialog also exposes Switch, Scope, End.

| Node | Capture | Config panel / behavior |
|---|---|---|
| **Agent** | `12` | Configure/Test sub-tabs; Connection, Agent + model (Claude Sonnet 4.6), **Instructions (required)**, Microsoft IQ. 3 issues until instructions set. |
| **Classify** | `13` | AI classification routing (categories / instructions). |
| **M365 Copilot** | `14` | Calls Microsoft 365 Copilot. |
| **Human review** | `15` | Pauses for approval (approvers / prompt). |
| **Connector** | `16` | Opens **Connector catalog** (Office 365, OneDrive, SharePoint, X, RSS, Dropbox… 1000+). Picker — does not place a node until chosen. |
| **Function** | `17` | Opens **Select a function**: Data Operations (7), Date Time (6), HTTP (3), Schedule (2), Request (1). Picker. |
| **Variable** | `18` | **Initialize Variable**: name (required) · Type (String) · Value (dynamic content). |
| **If/Else** | `19` | Condition builder (AND, Property/Operator/Value, Add row); **Else branch auto-created**; Add a branch. |
| **Loop** | `20` | Dashed **container** + inner `+`. Loop type **For each**, Array expression, **Run sequentially** toggle (parallel by default). |
| **Switch** | `22` | Case 1 + **Default auto-created**; Switch expression, Match value, Add a case. |
| **Scope** | `23` | Dashed **container** + inner `+`. Groups actions; **any inner failure fails the whole scope**. |
| **End** | `24` | Terminator; **Run status** = Succeeded (dropdown). |
| **Note** | `21` | Freestanding yellow sticky — **not wired into the flow**. |

- **Every placed node** shows a **"Setup needed"** badge + a **health-center banner** (*"N new issue(s)
  detected" → Open health center / Dismiss*) and a per-field **validation toast** until configured.
- **Container nodes** (Loop, Scope) render as dashed rectangles with a nested `+` to add inner steps.

### Reliable per-node capture pattern (Playwright MCP)
1. `page.goto('…/flows/new/canvas')` + `waitForTimeout(3500)` — resets canvas to just **Start**.
2. `getByRole('button', { name: 'Add a step after Start' }).first().click()` + `waitForTimeout(1500)`.
3. `getByRole('button', { name: 'Select action: <NodeName>' }).click()` + `waitForTimeout(2500)`.
4. `browser_take_screenshot` → `captures-2026-06-17/raw/NN-node-<name>.png`.

Refs change every snapshot — use **role/text locators** via `browser_run_code`, not stale refs.
Clicking an agent name in the list opens a **new browser tab** (index 1) — `browser_tabs select index:1`.

## Step 24 — Showcase workflow: Incident Triage and Routing (darbotlabs tenant)

End-to-end build of a branching workflow, captured step-by-step. Tenant: Cypherdyne
(darbotlabs / darbot@timelarp.com). Workflow id `29162552-181c-6272-eadf-4638b99c471e`.
Annotated captures: `captures-2026-06-17/showcase/annotated/00..16`.

**Pattern**

```
Start (trigger: text input "incidentText")
  -> Variable  severity = "unclassified"  (String)
  -> Classify  incidentText into { Critical | Standard | Other }
       Critical -> Human review   (Outlook approval: Title/Message/Assigned to)
       Standard -> Agent          (GPT model, free-text triage response)
       Other    -> Note           (sticky: manual-triage fallback, no automated action)
```

**Build order (00-16)**

| # | Capture | Step |
|---|---|---|
| 00 | `00-workflows-list-darbotlabs` | Workflows list in the darbotlabs environment; New workflow entry point. |
| 01 | `01-new-blank-canvas` | Blank canvas with the single Start (trigger) node; left Add palette. |
| 02 | `02-renamed-workflow` | Rename the workflow title to "Incident Triage and Routing". |
| 03 | `03-trigger-input-types` | Trigger config: pick an input type. |
| 04 | `04-trigger-input-text-added` | Text input `incidentText` added to the trigger. |
| 05 | `05-add-action-catalog` | Add-action catalog (Agent / Classify / Variable / ...). |
| 06 | `06-node-variable-severity` | Variable node: name=severity, Type=String, Value=unclassified. |
| 07 | `07-add-catalog-after-variable` | Add next action after Variable -> Classify. |
| 08 | `08-classify-configured` | Classify configured with Critical / Standard / Other + descriptions. |
| 09 | `09-human-review-critical-branch` | Human review on the Critical branch (config panel). |
| 10 | `10-human-review-configured` | Human review configured (Channel=Outlook, inputs mapped). |
| 11 | `11-human-review-complete` | Critical branch complete. |
| 12 | `12-agent-standard-branch` | Agent node on the Standard branch. |
| 13 | `13-agent-configured-clean` | Agent configured, no errors (fit-to-view). |
| 14 | `14-add-catalog-other-branch` | Add action on the Other branch. |
| 15 | `15-note-other-branch` | Yellow Note (fallback) on the Other branch. |
| 16 | `16-published` | Published; success banner, Test enabled. |

**Gotchas confirmed during this build**

- **Agent node Output field.** Defaults to **Text response**. Selecting **Structured output** /
  **Custom structured output** adds REQUIRED property fields, which triggers
  *"Fix 1 error before publishing"* and reinstates the **Setup needed** badge. Fix: reselect
  **Text response** (`getByRole('option', { name: 'Text response' })`). Use structured output only
  when you will actually fill every required property.
- **Escape closes the panel and commits.** Pressing Escape while an Output dropdown is open closes
  the whole node panel AND commits an unintended value. Click the desired option explicitly.
- **Note node is a canvas sticky, not a step.** testid `action-item-canvasNote`; it is not wired
  into the flow. Edit by double-click (focuses a textarea); set the value, then click empty canvas
  to commit. Used here to document the Other-branch fallback without adding an automated action.
- **Save / Publish.** Save button testid `save-button` (disabled = already saved). Publish via
  `getByRole('button', { name: 'Publish', exact: true })`; takes ~8s. Afterward the tooltip becomes
  *"Republish to re-enable the running flow (no new changes)"* and **Test** enables.

---

# Process review — building a helper agent in Coral

### What worked well
- **Build canvas is fast and legible** — Name → Instructions → Model → Knowledge → Skill on one page
  with live side-panel chips.
- **Preview grounds correctly** — with Foundry IQ KB `raybot-kb` attached, Preview returns accurate
  Ray answers **with a Citations panel**. This is the real proof the agent works.
- **Settings dialog is well-organized** (four clean tabs); sane moderation/auth defaults.
- **Build-tab logo published with no friction** (no admin gate).

### Friction & gaps (by impact)
1. **Publish-before-preview ordering is unintuitive** — Edit details / channel validation stay gated
   until you publish, so you publish a half-configured agent to unlock the next step.
2. **Teams app never reaches the tenant catalog** — every publish 500s on `msteams/app/status` and the
   Edit-details PUT carries `isConsentProvidedToChangeACPToAny=false` (ACP consent gate). Raybot is
   **not** in Teams "Built for your org," yet the maker UI shows the channel "enabled." A tenant-admin
   blocker that the UI gives **no actionable signal** for.
3. **Teams app-package icon can't be saved** for the same ACP reason (upload succeeds, Save rejected).
4. **Evaluate harness doesn't match Preview** — the same 6 questions that ground perfectly in Preview
   score **0%** in Evaluate (draft returns the fallback; Published 500s). Eval scores are not a
   trustworthy quality signal today.
5. **Monitor gaps** — AI Summary failed; Download Sessions unavailable.
6. **Automation fragility** — deep SPA `browser_navigate` can drop the session and force re-MFA;
   in-app clicks are more reliable. Adjacent React fields jumble with `type`/`fill` — use the native
   value setter via `evaluate`.

### Recommendations
- For internal Teams distribution, secure **ACP consent + msteams channel registration** with a tenant
  admin **before** promising Teams availability — the single largest blocker, invisible in the maker UI.
- Treat **Preview** (not Evaluate) as the functional acceptance gate until the eval runtime grounds
  like Preview.
- Add a **greeting + 3–4 suggested prompts** before sharing — cheap, high-impact UX win.
- Keep the **screenshot-after-each-action** discipline — it is what surfaced the silent 500s and the
  consent flag the UI never explained.

**Status:** Raybot is **built, grounded, and published** — fully functional in **Preview** with
citations. **Teams/M365 catalog registration is blocked** pending tenant-admin consent (ACP), not a
maker-side defect.

---

# Phase 8 — Showcase workflow catalog (11 real connector-backed workflows, rebuilt 2026-06-19)

Built and published 11 reusable showcase workflows in the Coral Workflows designer
(darbotlabs / Cypherdyne tenant, env `cf7ff9ef-f698-e22d-b864-28f0b7851614`, designer
v23.4.2). These REPLACE the earlier stub catalog (Variable + Classify + Note), which was
discarded. Each workflow is now a real end-to-end pipeline following a
**Connector -> Agent -> Human review** pattern:

- A **Start** trigger with one typed **Text input** (the per-workflow query/scope).
- A first-party **Connector** action (GitHub *Search Github using Query*, or Office 365
  Users *Search for users*) with the input bound to its primary parameter and a live,
  green-check connection. Three workflows are agent-first (no connector) by design.
- An **Agent** step whose instructions analyze the connector output and end with a single
  machine-readable decision signal line (for example `ROTATION: yes/no`).
- A **Human review** gate assigned to `darbot@timelarp.com` with a **Yes/No** approval
  input, so nothing actions without sign-off.

| # | Workflow | Input | Connector | Decision signal | Flow id (8) |
|---|----------|-------|-----------|-----------------|-------------|
| 01 | GitHub Key and Token Lifecycle | repoQuery | GitHub: Search Github using Query | ROTATION | 15a4f189 |
| 02 | GitHub PR Triage and Review Routing | prQuery | GitHub: Search Github using Query | MERGE_BLOCK | 4362af9a |
| 03 | GitHub Issue Auto-Labeler | issueQuery | GitHub: Search Github using Query | APPLY_LABELS | c9d8fa92 |
| 04 | Secret Exposure Scan and Alert | secretQuery | GitHub: Search Github using Query | SECRET_EXPOSED | a10da6bc |
| 05 | Repo Onboarding Provisioner | repoQuery | GitHub: Search Github using Query | PROVISION | e3dada34 |
| 06 | Release Notes Generator | releaseQuery | GitHub: Search Github using Query | BREAKING_CHANGES | 3825f5a1 |
| 07 | Incident to Teams Bridge | incidentText | none (agent first) | POST_TO_TEAMS | 50074e25 |
| 08 | Quarterly Access Review | accessScope | Office 365 Users: Search for users | FLAG_FOR_REVOCATION | 0ea6baa7 |
| 09 | Dependency Health Monitor | depQuery | GitHub: Search Github using Query | DEPENDENCY_ACTION_REQUIRED | d4cda0ba |
| 10 | Docs Capture and Publish Pipeline | docTopic | none (agent first) | READY_TO_PUBLISH | cee82ed1 |
| 11 | Cloud Key Rotation Orchestrator | keyScope | none (agent first) | ROTATION_APPROVAL_REQUIRED | d4a383ef |

Per-workflow step captures: `captures-2026-06-18/wfNN-real/` (01-connector-bound,
02-full-flow-built, 03-published). Annotated full-flow frames with node-level callouts:
`captures-2026-06-18/annotated-real/wfNN-real.png` (generated by
`coral-schema/annotate_real_builds.py`, driven by the measured node-rect sidecar
`captures-2026-06-18/node-rects.json`).

### Reliable build + publish lessons (Coral designer, real connectors)
- The `/flows/new/canvas` deep link **redirects to `/workflows`**; click the **New
  Workflow** primary button (`getByTestId('my-work-create').getByText('New Workflow')`).
  The chevron menu only offers "New classic workflow" — do not use it.
- Add the **Connector** via `getByTestId('action-item-connector')`, search the connector
  family, then pick the exact action (`Select action: Search Github using Query`). Bind the
  input with `Insert dynamic content` (use `.first()` — there is one dynamic button per
  field) and verify the token chip reads `<var>x`. The GitHub/O365 connection auto-binds to
  the signed-in account with a green check.
- **Agent instructions must be typed as one continuous line** (no newlines, no inline
  dynamic tokens) — a newline or `/` triggers the slash menu and truncates the instruction.
- After saving an **Agent** step with Ctrl+S the **config panel stays open and blocks the
  next "Add a step after Agent" picker**. Close it (Close button + click empty canvas)
  before adding the Human review step; otherwise the picker times out. Build Agent and Human
  review in **separate calls** for reliability.
- **Human review**: set Title and Message via their Token input comboboxes, type the
  assignee email and pick the resolved person option, then add a **Yes/No** input for the
  approval. The console spams benign `advancedapprovals/listDynamicProperties` 500s.
- After Publish, the **Test** button enables a few seconds later — re-check after a short
  wait to confirm the published state.
- Captures were saved as PNG stills after each command (yumlog screen recording is not
  installed in this environment).

### Parallel session-history harvest
A parallel agent mined 262 titled session plans + 145 skills + the Coral playbook and
returned **25 ranked automation candidates** (top net-new: Bulk Agent Security Hardening,
Eval-at-Publish ALM Gate, Workshop Pool Provisioner, HTML Wiki Builder, GitHub Repo
Bootstrap, RoB Report Generator). Full report: `coral-schema/automation-candidates.md`.

---

*Legacy narrative preserved in `RUNBOOK.legacy.md`. Screenshot crosswalk in `screenshot-map.md`.
Full Coral UI schema audit in `coral-schema/` (open `coral-ui-audit.html`).*
