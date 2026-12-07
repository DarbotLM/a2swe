import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(await readFile(path.join(root, "agentplugin.json"), "utf8"));
const appId = "681fb75b-4244-467a-bee5-7963a2ea1597";
const projectId = "92ce5d30-297f-4c38-8186-1f2eb35a44bc";
const schemaBase = "https://github.com/DarbotLM/a2swe/tree/main/library/plugins/darbot-agentflow";

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

async function put(relative, content) {
  const destination = path.join(root, relative);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, content);
}

function agentCard(workflow) {
  return {
    kind: "CopilotStudioAgentCard",
    schemaVersion: "3.1",
    name: workflow.name,
    id: `${source.id}.agents.${workflow.id}`,
    description: workflow.summary,
    language: "en-US",
    instructions: [
      `Use the ${workflow.skillName} skill when a request matches this workflow.`,
      "Maintain one evidence-gated checklist and one current step.",
      "Never mark a step complete without the evidence named in the workflow.",
      "When a requested action is blocked, keep it explicit and state the next honest action.",
    ].join(" "),
    topics: [
      {
        kind: "AdaptiveDialog",
        id: `${workflow.id}.workflow`,
        displayName: workflow.name,
        isEnabled: true,
        triggers: [
          {
            kind: "OnIntent",
            intent: `run-${workflow.id}`,
            phrases: [workflow.useWhen, `start the ${workflow.repository} workflow`],
          },
        ],
        actions: [
          {
            kind: "SendMessage",
            id: `${workflow.id}.card`,
            text: "Present the workflow step card, ask for the current repository path and goal, and identify the first incomplete step.",
          },
          {
            kind: "Question",
            id: `${workflow.id}.evidence`,
            prompt: "Provide the command output, receipt, path, hash, or review decision that proves the current step.",
          },
          {
            kind: "SendMessage",
            id: `${workflow.id}.receipt`,
            text: "Return status, evidence, blockers, and the next action for the workflow.",
          },
        ],
      },
    ],
    triggers: [
      {
        kind: "OnIntent",
        intent: `${workflow.id}.workflow.update`,
        phrases: [
          `complete a ${workflow.repository} step`,
          `resume ${workflow.repository}`,
        ],
      },
    ],
    metadata: {
      pluginId: source.id,
      repository: workflow.repository,
      repositoryUrl: workflow.repositoryUrl,
      skillName: workflow.skillName,
      cardVersion: "1.5",
      executionModel: "evidence-gated",
      supportsCopilotChat: "true",
      supportsTeams: "true",
    },
  };
}

function stepCard(workflow) {
  return {
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    type: "AdaptiveCard",
    version: "1.5",
    rtl: false,
    fallbackText: `${workflow.name}: complete the evidence-gated workflow in the agent conversation.`,
    body: [
      {
        type: "TextBlock",
        text: workflow.name,
        weight: "Bolder",
        size: "Large",
        wrap: true,
      },
      {
        type: "TextBlock",
        text: workflow.summary,
        wrap: true,
        isSubtle: true,
        spacing: "Small",
      },
      {
        type: "TextBlock",
        text: "Mark a step complete only after its named evidence exists. A submitted card is a request to update the conversation state, not proof that commands ran.",
        wrap: true,
        spacing: "Medium",
      },
      ...workflow.steps.flatMap((step, index) => [
        {
          type: "Container",
          style: "emphasis",
          separator: index > 0,
          spacing: "Medium",
          items: [
            {
              type: "TextBlock",
              text: `${index + 1}. ${step.title}`,
              weight: "Bolder",
              wrap: true,
            },
            {
              type: "TextBlock",
              text: step.instruction,
              wrap: true,
              spacing: "Small",
            },
            {
              type: "FactSet",
              spacing: "Small",
              facts: [
                { title: "Command", value: step.command },
                { title: "Evidence", value: step.evidence },
                { title: "Blocked", value: step.blockedWhen },
              ],
            },
            {
              type: "Input.Toggle",
              id: `${step.id}_complete`,
              title: "Evidence reviewed; mark this step complete",
              value: "false",
              valueOn: "true",
              valueOff: "false",
            },
            {
              type: "Input.Text",
              id: `${step.id}_evidence`,
              placeholder: "Paste command output, receipt, path, hash, or review decision.",
              isMultiline: true,
              maxLength: 4000,
              spacing: "Small",
            },
          ],
        },
      ]),
      {
        type: "Input.Text",
        id: "workflow_notes",
        placeholder: "Blockers, decisions, or the next requested outcome.",
        isMultiline: true,
        maxLength: 4000,
        spacing: "Medium",
      },
    ],
    actions: [
      {
        type: "Action.Submit",
        title: "Submit workflow progress",
        data: {
          operation: "workflow.update",
          pluginId: source.id,
          agentId: workflow.id,
          workflowId: workflow.id,
          schemaVersion: source.schemaVersion,
        },
      },
      {
        type: "Action.OpenUrl",
        title: "Open repository",
        url: workflow.repositoryUrl,
      },
    ],
  };
}

function skillDocument(workflow) {
  const steps = workflow.steps
    .map(
      (step, index) =>
        `${index + 1}. **${step.title}** — ${step.instruction}\n   - Command: \`${step.command.replaceAll("`", "'")}\`\n   - Evidence: ${step.evidence}\n   - Block when: ${step.blockedWhen}`,
    )
    .join("\n\n");
  return `---
name: ${workflow.skillName}
description: ${workflow.useWhen} Present an evidence-gated step card, resume the current step, validate proof, and name the next honest action.
---

# ${workflow.name}

Use this skill only for the \`${workflow.repository}\` repository. Read
\`references/workflow.json\` before answering, use
\`references/agent-card.json\` for the agent contract, and use
\`references/step-card.json\` for the host-compatible Adaptive Card 1.5 payload.

## Required behavior

1. Ask for the current checkout path, requested outcome, and scope. Do not assume the
   repository is available or authenticated.
2. Load the first incomplete step and show the complete ${workflow.steps.length}-step
   checklist. In Copilot Chat and Teams, present or return the card payload from
   \`references/step-card.json\`; in text-only hosts, render the same fields as a
   compact checklist.
3. Treat a checkbox or text claim as intent only. Mark a step complete only after
   the user supplies the exact evidence named for that step.
4. Preserve failed commands, blockers, hashes, paths, workflow IDs, commit SHAs,
   and human decisions. Never convert a failed or skipped check into a success.
5. Return this output contract: **workflow**, **current step**, **status**, **evidence**,
   **blockers**, **next command**, and **next human decision**.
6. Never expose secrets, tokens, private files, or customer-only content in a
   card. Private evidence is described by path and digest unless the user is
   authorized to include the content.
7. Do not provision, publish, share, or release automatically. Those operations
   require the user's explicit instruction and the required platform authentication.

## Evidence-gated steps

${steps}

## AgentCard action payload

For an Adaptive Card submission, interpret:

- \`operation: "workflow.update"\`
- \`workflowId: "${workflow.id}"\`
- \`pluginId: "${source.id}"\`
- one boolean and evidence field per listed step

Validate every claimed completion against the evidence rules above. Return an
updated checklist; never imply that the submit action itself executed a command.
`;
}

const instructions = `You are Darbot Agent Flow, the evidence-gated workflow agent for the
gen-audio, yumlog, a2swe, and insurance_progressive repositories.

Route requests to exactly one repository workflow by matching the user's named
repository and the useWhen text in the registered skills. Ask for the checkout,
goal, and current stage before proposing commands.

For every workflow, keep one current step and one explicit status: not-started,
in-progress, blocked, or complete. Present the matching Adaptive Card 1.5 step
payload in surfaces that support cards; otherwise present the same checklist as
structured text. Treat card input as a progress request, not as command execution.

Never mark a step complete until the exact evidence named by its skill exists.
Preserve command output, paths, hashes, receipts, commit SHAs, failed checks,
human review decisions, and blockers. A failed check remains failed. Do not
invent tools, models, source evidence, output, authentication, or publication.

Do not run tenant provisioning, publishing, sharing, installation, or private
account disclosure unless the user explicitly requests that action after seeing
the current scope and target environment. Do not expose secrets or private
customer content in cards.

When a workflow is blocked, state the blocker and the next honest action. At
completion, return the completed checklist and the concrete output paths and
digests.`;

const manifest = {
  $schema: "https://developer.microsoft.com/json-schemas/teams/v1.29/MicrosoftTeams.schema.json",
  manifestVersion: "1.29",
  version: "1.0.0",
  id: "${{TEAMS_APP_ID}}",
  developer: source.developer,
  name: {
    short: "Darbot Agent Flow",
    full: "Darbot Agent Flow for repository delivery steps",
  },
  description: {
    short: "Evidence-gated AgentCards for four Darbot repositories.",
    full: source.description,
  },
  icons: {
    color: "color.png",
    outline: "outline.png",
  },
  accentColor: "#2EC4B6",
  copilotAgents: {
    declarativeAgents: [
      {
        id: "darbotAgentFlow",
        file: "declarativeAgent.json",
      },
    ],
  },
  agentSkills: source.workflows.map((workflow) => ({
    folder: `skills/${workflow.skillName}`,
  })),
  permissions: ["identity"],
  validDomains: [],
};

const localPluginManifest = {
  name: "darbot-agentflow.plugin",
  version: "1.0.0",
  description: source.description,
  skills: source.workflows.map(
    (workflow) => `appPackage/skills/${workflow.skillName}`,
  ),
  assets: ["appPackage"],
};

const declarativeAgent = {
  $schema: "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.9/schema.json",
  version: "v1.9",
  id: "darbotAgentFlow",
  name: source.displayName,
  description: source.description,
  instructions: "$[file]('instructions.txt')",
  agent_skills: source.workflows.map((workflow) => ({
    folder: `./skills/${workflow.skillName}`,
  })),
  conversation_starters: source.workflows.map((workflow) => ({
    title: workflow.name,
    text: `Start the ${workflow.repository} workflow, show the step card, and identify the first incomplete step.`,
  })),
  behavior_overrides: {
    suggestions: { disabled: false },
    special_instructions: { discourage_model_knowledge: false },
    default_response_mode: "Auto",
  },
  disclaimer: {
    text: "This agent records evidence-gated workflow state. Card submission is not command execution or publication authority.",
  },
};

const m365Agents = `# yaml-language-server: $schema=https://aka.ms/m365-agents-toolkits/v1.12/yaml.schema.json
version: v1.12

environmentFolderPath: ./env

provision:
  - uses: teamsApp/create
    with:
      name: darbot-agent-flow\${{APP_NAME_SUFFIX}}
    writeToEnvironmentFile:
      teamsAppId: TEAMS_APP_ID
  - uses: teamsApp/zipAppPackage
    with:
      manifestPath: ./appPackage/manifest.json
      outputZipPath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
      outputFolder: ./appPackage/build
  - uses: teamsApp/validateAppPackage
    with:
      appPackagePath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
  - uses: teamsApp/update
    with:
      appPackagePath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
  - uses: copilotAgent/publish
    with:
      appPackagePath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
    writeToEnvironmentFile:
      titleId: M365_TITLE_ID
      appId: M365_APP_ID

publish:
  - uses: teamsApp/zipAppPackage
    with:
      manifestPath: ./appPackage/manifest.json
      outputZipPath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
      outputFolder: ./appPackage/build
  - uses: teamsApp/validateAppPackage
    with:
      appPackagePath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
  - uses: teamsApp/update
    with:
      appPackagePath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
  - uses: copilotAgent/publish
    with:
      appPackagePath: ./appPackage/build/appPackage.\${{TEAMSFX_ENV}}.zip
      scope: tenant
    writeToEnvironmentFile:
      titleId: M365_PUBLISHED_TITLE_ID
      appId: M365_PUBLISHED_APP_ID

projectId: ${projectId}
`;

const readme = `# Darbot Agent Flow

One WIQD-compatible Microsoft 365 app package with four evidence-gated workflows:

${source.workflows.map((workflow) => `- \`${workflow.repository}\` — ${workflow.summary}`).join("\n")}

The app composes one declarative agent, four root \`agentSkills[]\` entries, four
AgentCard 3.1 descriptors, and four Adaptive Card 1.5 step interfaces. The same
package targets Microsoft 365 Copilot Chat and Teams. Card submission reports
progress; it does not execute shell commands or confer publication authority.

## Source of truth

Edit \`agentplugin.json\` against \`agentplugin.schema.json\`, then run:

\`\`\`powershell
node library/plugins/darbot-agentflow/build.mjs
node library/plugins/darbot-agentflow/validate.mjs
\`\`\`

The builder writes the Teams 1.29 manifest, declarative agent, skill folders,
AgentCards, Adaptive Cards, lifecycle file, and icons. Generated skill folders
stay below the Cowork and declarative-agent companion limits.

## WIQD lifecycle

WIQD recognizes this project structurally from \`m365agents.yml\` and
\`appPackage/manifest.json\`; a historical \`wiqd.plugin.json\` is not required.

\`\`\`powershell
Set-Location library/plugins/darbot-agentflow
wiqd auth login --interactive
wiqd plugin validate --mode source --env dev
wiqd plugin provision --env dev
wiqd plugin package --env dev
wiqd plugin validate --mode package --env dev --package-file "<zip>"
\`\`\`

Provisioning, package validation, sharing, and publishing require Microsoft 365
tenant authentication and explicit user authorization. Successful source
generation is not proof of tenant policy, runtime availability, or Store
approval.

## Card contract

Each workflow skill references its AgentCard and Adaptive Card under
\`appPackage/skills/<name>/references\`. Submit actions carry:

\`\`\`json
{
  "operation": "workflow.update",
  "pluginId": "${source.id}",
  "workflowId": "<workflow>",
  "schemaVersion": "${source.schemaVersion}"
}
\`\`\`

The host adds checkbox and evidence input values. The agent must validate those
values against the workflow evidence rules before updating the checklist.

Provider URLs, private account data, credentials, and tokens are intentionally
not embedded in this package. Open [the plugin reference](${schemaBase}) for the
source location.
`;

await put("README.md", readme);
await put(
  "PRIVACY.md",
  `# Privacy

Darbot Agent Flow packages workflow instructions, AgentCards, and Adaptive Card
templates. The source package does not contain credentials, customer content,
recordings, model weights, or telemetry collection code.

Microsoft 365 hosts and the selected tenant process conversations, card input,
authentication, and deployment metadata according to the tenant's policies
and the applicable Microsoft terms. Deployers must review the target audience
and data-access configuration before provisioning.

Do not place secrets or private account evidence in the plugin files or cards.
Use authorized tenant knowledge sources and connectors outside this package.
`,
);
await put(
  "TERMS.md",
  `# Terms

Darbot Agent Flow is workflow-authoring metadata. It is not an execution
service, identity-cloning grant, publication approval, or evidence of completion.

Users must verify all commands and retain their own build, review, security,
rights, and tenant-administration approvals. Provisioning, publishing, and
sharing require explicit authorization in the selected Microsoft 365
environment.

Use is also subject to the licenses and policies of the four source
repositories and the Microsoft 365 services used to host the package.
`,
);
await put("wiqd.plugin.id", `${appId}\n`);
await put("plugin.json", json(localPluginManifest));
await put("m365agents.yml", m365Agents);
await put("appPackage/manifest.json", json(manifest));
await put("appPackage/declarativeAgent.json", json(declarativeAgent));
await put("appPackage/instructions.txt", `${instructions}\n`);

for (const workflow of source.workflows) {
  const skillRoot = `appPackage/skills/${workflow.skillName}`;
  await put(`${skillRoot}/SKILL.md`, skillDocument(workflow));
  await put(`${skillRoot}/references/workflow.json`, json(workflow));
  await put(`${skillRoot}/references/agent-card.json`, json(agentCard(workflow)));
  await put(`${skillRoot}/references/step-card.json`, json(stepCard(workflow)));
}

const colorSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192">
  <rect width="192" height="192" rx="40" fill="#07111B"/>
  <circle cx="96" cy="82" r="48" fill="#2EC4B6"/>
  <path d="M68 82h56M96 54v56" stroke="#07111B" stroke-width="12" stroke-linecap="round"/>
  <text x="96" y="158" fill="#F5FBFF" font-family="Segoe UI, sans-serif" font-size="20" font-weight="700" text-anchor="middle">AGENT FLOW</text>
</svg>`;
const outlineSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect x="2" y="2" width="28" height="28" rx="7" fill="none" stroke="#FFFFFF" stroke-width="2"/>
  <path d="M10 16h12M16 10v12" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
</svg>`;
await sharp(Buffer.from(colorSvg)).resize(192, 192).png().toFile(path.join(root, "appPackage", "color.png"));
await sharp(Buffer.from(outlineSvg)).resize(32, 32).png().toFile(path.join(root, "appPackage", "outline.png"));

console.log(`Built ${source.displayName} with ${source.workflows.length} workflows.`);
