import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import YAML from "yaml";
import sharp from "sharp";

const root = path.dirname(fileURLToPath(import.meta.url));
const readJson = async (relative) =>
  JSON.parse(await readFile(path.join(root, relative), "utf8"));
const source = await readJson("agentplugin.json");
const schema = await readJson("agentplugin.schema.json");
const ajv = new Ajv2020({ allErrors: true, strict: false, validateFormats: false });
const validate = ajv.compile(schema);
assert.equal(validate(source), true, ajv.errorsText(validate.errors));

assert.equal(new Set(source.workflows.map((item) => item.id)).size, source.workflows.length);
assert.equal(new Set(source.workflows.map((item) => item.skillName)).size, source.workflows.length);

const manifest = await readJson("appPackage/manifest.json");
const agent = await readJson("appPackage/declarativeAgent.json");
assert.equal(manifest.$schema, "https://developer.microsoft.com/json-schemas/teams/v1.29/MicrosoftTeams.schema.json");
assert.equal(manifest.manifestVersion, "1.29");
assert.equal(manifest.copilotAgents.declarativeAgents[0].file, "declarativeAgent.json");
assert.equal(manifest.agentSkills.length, source.workflows.length);
assert.equal(agent.version, "v1.9");
assert.equal(agent.agent_skills.length, source.workflows.length);
assert.equal(agent.conversation_starters.length, source.workflows.length);

const lifecycle = YAML.parse(await readFile(path.join(root, "m365agents.yml"), "utf8"));
assert.equal(lifecycle.version, "v1.12");
assert.ok(lifecycle.provision.some((step) => step.uses === "teamsApp/zipAppPackage"));
assert.ok(lifecycle.publish.some((step) => step.uses === "copilotAgent/publish"));
assert.match(await readFile(path.join(root, "wiqd.plugin.id"), "utf8"), /^[0-9a-f-]{36}\n?$/i);
const localPlugin = await readJson("plugin.json");
assert.equal(localPlugin.name, "darbot-agentflow.plugin");
assert.equal(localPlugin.skills.length, source.workflows.length);
assert.deepEqual(localPlugin.assets, ["appPackage"]);

for (const workflow of source.workflows) {
  assert.equal(new Set(workflow.steps.map((step) => step.id)).size, workflow.steps.length);
  const skillRoot = `appPackage/skills/${workflow.skillName}`;
  assert.equal(workflow.skillPath, `${skillRoot}/SKILL.md`);
  assert.equal(workflow.workflowPath, `${skillRoot}/references/workflow.json`);
  assert.equal(workflow.agentCardPath, `${skillRoot}/references/agent-card.json`);
  assert.equal(workflow.adaptiveCardPath, `${skillRoot}/references/step-card.json`);
  const skill = await readFile(path.join(root, skillRoot, "SKILL.md"), "utf8");
  const name = skill.match(/^---\nname: (.+)\ndescription:/)?.[1];
  assert.equal(name, workflow.skillName);
  const savedWorkflow = await readJson(path.join(skillRoot, "references/workflow.json"));
  const card = await readJson(path.join(skillRoot, "references/agent-card.json"));
  const adaptive = await readJson(path.join(skillRoot, "references/step-card.json"));
  assert.deepEqual(savedWorkflow, workflow);
  assert.equal(card.kind, "CopilotStudioAgentCard");
  assert.equal(card.schemaVersion, "3.1");
  assert.equal(card.id, `${source.id}.agents.${workflow.id}`);
  assert.ok(card.topics.length > 0);
  assert.equal(adaptive.type, "AdaptiveCard");
  assert.equal(adaptive.version, "1.5");
  assert.equal(adaptive.body.filter((item) => item.type === "Container").length, workflow.steps.length);
  assert.equal(adaptive.actions[0].type, "Action.Submit");
  assert.equal(adaptive.actions[0].data.workflowId, workflow.id);
  assert.ok((await readdir(path.join(root, skillRoot, "references"))).length >= 3);
  assert.ok(
    manifest.agentSkills.some((entry) => entry.folder === `skills/${workflow.skillName}`),
  );
}

for (const [file, expected] of [
  ["appPackage/color.png", [192, 192]],
  ["appPackage/outline.png", [32, 32]],
]) {
  const metadata = await sharp(path.join(root, file)).metadata();
  assert.deepEqual([metadata.width, metadata.height], expected);
  assert.equal(metadata.format, "png");
}

const pluginRoot = await readdir(path.join(root, "appPackage"));
assert.ok(pluginRoot.includes("manifest.json"));
assert.ok(pluginRoot.includes("declarativeAgent.json"));
assert.ok(pluginRoot.includes("instructions.txt"));
console.log(`Validated ${source.displayName}: ${source.workflows.length} workflows, AgentCards, Adaptive Cards, and M365 app package.`);
