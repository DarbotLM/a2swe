# Step-by-step: workflows, apps and agents in Copilot Studio, surfaced in Microsoft 365 Copilot

As of 2026-11-20. Every UI label and rule below comes from the Microsoft Learn captures in
`sources/`; bracketed IDs (for example `[ev-07]`) point at evidence spans in
`../canonical/domain-pack.json`. Tenant licensing, Copilot Credit use and regional
availability are out of scope.

## 0. Plan the solution

| Need | Build | Harness | Evidence |
|---|---|---|---|
| Conversation, judgment, multi-step reasoning | Agent | Microsoft Copilot harness | [ev-04] |
| Rule-based, predictable conversation | Classic agent | Standard harness | [ev-05], [ev-10] |
| Repeatable steps with AI actions and approvals | Workflow | Microsoft Copilot harness | [ev-06] |
| Deterministic automation for classic agents | Agent flow | Standard harness | [ev-09], [ev-10] |
| Structured data entry or a business UI | App (preview) | GitHub Copilot harness | [ev-03], [ev-11] |

The building blocks collaborate: a workflow can call an agent, and an agent can call
workflows [ev-02], [ev-13].

**Worked example used below:** an *Expense Helper* agent answers policy questions and
submits expense requests through a *Submit expense* workflow; a companion *Expense
tracker* app lets finance review entries.

## 1. Build the workflow

1. In Copilot Studio select **Workflows**, then **New workflow**.
2. Choose the trigger **When an agent calls the workflow** so agents can use it as a tool [ev-08].
   (Other triggers: on demand, on a schedule, or on an event.)
3. Add at least one action in the visual designer [ev-07], for example:
   - **Connector**: write the request to a SharePoint list or Dataverse table.
   - **AI capability**: run a prompt that classifies the expense category.
   - **Human in the loop**: request missing information from the submitter.
4. Return a result to the calling agent and save. Test individual nodes in the designer.
5. On the **Workflows** page confirm the workflow is **Enabled**; a disabled workflow keeps
   its definition but its trigger does not start runs.

*Classic agents:* build an **agent flow** instead. Agent flows are deterministic and
rule-based, and are created and managed as classic agents on the standard harness
[ev-09], [ev-10].

## 2. Build the app (preview)

1. In Copilot Studio start app creation and describe the requirement in plain language,
   for example "An expense tracker where finance can filter, approve and comment on submitted expenses."
2. Answer any clarifying questions; Copilot Studio proposes an approach and generates an
   interactive preview [ev-11].
3. Refine through conversation; use the **Data** and **Connections** views to bind approved data.
4. Validate behavior in the preview, then **Publish** and **Share** with selected people or groups.
5. Remember the identity boundary: sharing never grants data access a user did not already
   have [ev-12]. Apps are created in your personal environment by default and follow its policies.

> Apps are published and shared on their own. The sources do not state that apps appear
> inside Microsoft 365 Copilot; reach them through the agent (for example, a link in an answer)
> or direct sharing.

## 3. Build the agent

1. On the Copilot Studio **Home** page, describe the agent, for example "Help employees
   understand expense policy and submit expenses." Copilot Studio generates the name,
   description and instructions [ev-14].
2. On the **Overview** page refine the instructions, for example
   "When a user wants to submit an expense, collect amount, date and category, then call Submit expense."
3. **Knowledge**: add the expense policy site or SharePoint library.
4. **Tools**: add the *Submit expense* workflow (it is listed because of its agent trigger) [ev-08], [ev-13].
5. **Test**: ask questions in the test chat, change instructions, and test again [ev-15].

## 4. Publish

1. Select **Publish**, then confirm. Publishing can take a few minutes and updates every
   connected channel [ev-16].
2. Keep **Authenticate with Microsoft** (the default) so the agent uses Microsoft Entra ID in
   Teams and Microsoft Copilot without manual setup [ev-17].
3. Republish after every change; ongoing chats pick up new content after a new session
   (type `start over` in Teams).

## 5. Connect the agent to Microsoft 365 Copilot

1. Publish at least once first [ev-18].
2. Open the configuration panel for the **Teams and Microsoft Copilot** channels.
3. Under **Turn on Microsoft 365**, keep **Make agent available in Microsoft Copilot**
   selected; otherwise the agent only reaches Teams [ev-19].
4. Select **Add channel**.
5. Select **Edit details** to set icon, color, descriptions, developer name, website,
   privacy statement and terms of use, then **Save**.
6. Select **See agent in Teams**, then **Add**. This installs the agent in both Teams and
   Microsoft Copilot.

## 6. How it surfaces in Microsoft 365 Copilot

| Surface | What users see | How to get there | Evidence |
|---|---|---|---|
| Copilot chat | `@Expense Helper` in the agent picker | Type `@`, pick the agent, ask | [ev-20] |
| Agent list | Agent in the left-hand list | **See agent in Teams**, then **Add** | [ev-20] |
| Agent Store: Shared with you | Agent visible to shared users | **Availability options** > **Show to my teammates and shared users** > **Share** | [ev-22] |
| Agent Store: Built by your org | Agent visible org-wide | **Availability options** > **Show to everyone in my org** > **Submit to org catalog**, then admin approval | [ev-23] |
| Teams app store: Built for your org | Same approved agent | Admin approval; optional app setup policy to pin | [ev-23] |
| Workflow | Not a standalone item; runs as the agent's action | Agent calls it during the chat | [ev-08], [ev-13] |

Behind the scenes, connecting the channel adds the agent to the Microsoft plugin registry,
which feeds the Agent Store, the organization catalog and the Microsoft 365 admin center
[ev-21]. After approval, content-only updates need only a republish; changing the icon or
descriptions requires a new approval [ev-24].

## 7. Checklist

- [ ] Harness chosen for each building block.
- [ ] Workflow uses **When an agent calls the workflow** and is **Enabled**.
- [ ] App published and shared with the right group; data permissions reviewed.
- [ ] Agent instructions reference the workflow tool; test chat passes.
- [ ] Agent published; **Authenticate with Microsoft** retained.
- [ ] **Make agent available in Microsoft Copilot** selected; channel added.
- [ ] Agent appears under `@` in Copilot for a test user with access.
- [ ] Shared with you or Built by your org distribution chosen; admin approval tracked.
