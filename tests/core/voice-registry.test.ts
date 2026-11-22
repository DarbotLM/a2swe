import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { agentVoiceKey, configuredRevisionVariants, promotedVariantSlug, resolveAgentVoice, validateVoiceRegistry, voiceRegistry } from '../../packages/core/src/voice-registry.ts';
import type { VoiceRegistry } from '../../packages/core/src/voice-registry.ts';

const shipped = voiceRegistry();
const policy = (overrides: Partial<VoiceRegistry['selectionPolicy']>, agents = shipped.agents): VoiceRegistry =>
  validateVoiceRegistry({ ...structuredClone(shipped), agents, selectionPolicy: { ...shipped.selectionPolicy, ...overrides } });

test('agent name is the voice variable: registered agents get their own registered voice', () => {
  for (const [name, agent] of Object.entries(shipped.agents)) {
    const voice = resolveAgentVoice({ agentName: name });
    assert.equal(voice.profileId, agent.profileId);
    assert.equal(voice.voiceName, agent.voiceName);
    assert.equal(voice.resolution, 'agent');
  }
  assert.equal(new Set(Object.values(shipped.agents).map((agent) => agent.profileId)).size, Object.keys(shipped.agents).length,
    'each registered agent has its own voice');
  assert.equal(agentVoiceKey('  A2SWE Executive Engagement '), 'a2swe-executive-engagement');
});

test('default agent comes from config and is not Michael', () => {
  const voice = resolveAgentVoice({});
  assert.equal(voice.agentName, shipped.selectionPolicy.defaultAgentName);
  assert.notEqual(voice.profileId, 'am_michael');
});

test('unmapped agents derive a stable voice from their name, or fail loudly by policy', () => {
  const a = resolveAgentVoice({ agentName: 'brand-new-agent' });
  assert.equal(a.resolution, 'derived');
  assert.deepEqual(resolveAgentVoice({ agentName: 'brand-new-agent' }), a, 'derivation is deterministic');
  assert.ok(shipped.selectionPolicy.derivePool.includes(a.profileId));
  const derived = new Set(Array.from({ length: 12 }, (_, i) => resolveAgentVoice({ agentName: `agent-${i}` }).profileId));
  assert.ok(derived.size > 1, 'different agents do not collapse to one voice');
  assert.throws(() => resolveAgentVoice({ agentName: 'brand-new-agent' }, policy({ onUnmapped: 'fail' })), /unmapped_agent_voice: brand-new-agent/);
});

test('fixed and rotate-per-project policies come only from config', () => {
  assert.equal(resolveAgentVoice({ agentName: 'rae' }, policy({ mode: 'fixed', fixedProfileId: 'bm_lewis' })).profileId, 'bm_lewis');
  assert.throws(() => validateVoiceRegistry({ ...structuredClone(shipped), selectionPolicy: { ...shipped.selectionPolicy, mode: 'fixed' } }), /fixed_profile_invalid/);
  const rotate = policy({ mode: 'rotate-per-project' });
  const one = resolveAgentVoice({ projectId: 'project-one' }, rotate);
  assert.equal(one.resolution, 'rotate-per-project');
  assert.equal(resolveAgentVoice({ projectId: 'project-one' }, rotate).profileId, one.profileId);
  assert.throws(() => resolveAgentVoice({}, rotate), /voice_rotate_requires_project_id/);
});

test('explicit profile and ac3.1 agent card voice take precedence', () => {
  assert.equal(resolveAgentVoice({ agentName: 'rae', profileId: 'am_michael' }).resolution, 'explicit', 'historical projects keep their recorded voice');
  const card = { agent_name: 'marge', voice: { voice_id: 'bf_lily', provider: 'kokoro_onnx' } };
  const fromCard = resolveAgentVoice({ agentCard: card });
  assert.deepEqual([fromCard.agentName, fromCard.profileId, fromCard.resolution], ['marge', 'bf_lily', 'agent-card']);
  const vibe = resolveAgentVoice({ agentCard: { agent_name: 'rae', voice: { voice_id: 'en-alice_woman', provider: 'vibevoice' } } });
  assert.equal(vibe.profileId, shipped.agents.rae.profileId, 'non-Kokoro card voices fall through to the agent registry');
  assert.throws(() => resolveAgentVoice({ profileId: 'not_a_voice' }), /unknown_voice_profile/);
});

test('revision variants and promoteVariant are configuration', () => {
  const voice = resolveAgentVoice({ agentName: 'quinn' });
  assert.equal(configuredRevisionVariants(voice), `${voice.profileId}:kokoro_onnx`);
  const variants = [{ voice: 'af_bella', engine: 'kokoro_onnx' }, { voice: voice.profileId, engine: 'kokoro_onnx' }];
  assert.equal(promotedVariantSlug(variants, 'agent', voice.profileId), `${voice.profileId}-kokoro_onnx`);
  assert.equal(promotedVariantSlug(variants, 'first', voice.profileId), 'af_bella-kokoro_onnx');
  assert.equal(promotedVariantSlug(variants, 'af_bella-kokoro_onnx'), 'af_bella-kokoro_onnx');
  assert.throws(() => promotedVariantSlug(variants, 'bm_lewis-kokoro'), /promote_variant_not_rendered/);
  assert.throws(() => promotedVariantSlug([{ voice: 'af_bella', engine: 'kokoro_onnx' }], 'agent', voice.profileId), /promote_variant_agent_not_rendered/);
  assert.equal(shipped.release.promoteVariant, 'agent');
});

test('production code carries no Kokoro voice literal', () => {
  const files = ['packages/core/src/revisions.ts', 'packages/core/src/workspace.ts', 'packages/core/src/bob-narrative.ts', 'packages/core/src/media-remotion.ts',
    'packages/core/src/generation-bakeoff.ts', 'library/integrations/copilot/desktop.ts', 'apps/desktop/src/NewProject.tsx', 'apps/desktop/src/narrative-request.ts',
    'apps/desktop/src-tauri/src/native_session.rs', 'apps/desktop/src-tauri/src/voice_registry.rs', 'template/scripts/tts_build.py', 'template/scripts/verify_models.py'];
  for (const file of files) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /['"`](?:a|b)[fm]_[a-z]+['"`]/, `${file} hard-codes a voice`);
  }
});
