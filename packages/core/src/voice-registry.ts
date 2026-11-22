import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

/**
 * Voice registry: library/assets/speech/voice-profiles.json is the single source of voice selection.
 * A voice is resolved from an agent name (agentName -> agents[agentName].profileId). Code carries no voice literal;
 * every default (default agent, derive pool, revision variants, promoted variant) lives in that config file.
 */
export type SpeechEngine = 'kokoro_onnx' | 'kokoro';
export interface RegistryVoiceProfile {
  id: string; name: string; language: 'a' | 'b'; speed: number;
  voiceId?: string;
  blend?: { voiceId: string; weight: number }[];
  kind?: 'stock' | 'persona' | 'synthetic';
  description?: string;
  source?: string;
}
export interface AgentVoice { voiceName: string; profileId: string; engine?: SpeechEngine; source?: string }
export type VoiceSelectionMode = 'agent' | 'fixed' | 'rotate-per-project';
export interface VoiceSelectionPolicy {
  mode: VoiceSelectionMode;
  defaultAgentName: string;
  onUnmapped: 'fail' | 'derive';
  derivePool: string[];
  fixedProfileId?: string;
}
export type PromoteVariantSetting = 'agent' | 'first' | string;
export interface VoiceRegistry {
  schemaVersion: string;
  pronunciations: Record<string, string>;
  profiles: RegistryVoiceProfile[];
  selectionPolicy: VoiceSelectionPolicy;
  agents: Record<string, AgentVoice>;
  revisionVariants: string[];
  release: { promoteVariant: PromoteVariantSetting };
}
/** ac3.1 agent persona card (schemas/agentyankers/agent-persona.schema.json): agent_name plus voice.voice_id/provider. */
export interface AgentCardVoiceSource {
  agent_name?: string; name?: string;
  voice?: { voice_id?: string; provider?: string; library?: string };
}
export interface VoiceResolution {
  agentName: string; voiceName: string; profileId: string; engine: SpeechEngine;
  resolution: 'explicit' | 'agent-card' | 'agent' | 'derived' | 'fixed' | 'rotate-per-project';
}

const REGISTRY_URL = new URL('../../../library/assets/speech/voice-profiles.json', import.meta.url);
let cached: VoiceRegistry | undefined;

export function validateVoiceRegistry(value: unknown): VoiceRegistry {
  const registry = value as VoiceRegistry;
  if (!registry || typeof registry !== 'object' || !Array.isArray(registry.profiles)) throw new Error('voice_registry_profiles_missing');
  const ids = new Set(registry.profiles.map((profile) => profile.id));
  const policy = registry.selectionPolicy;
  if (!policy || !['agent', 'fixed', 'rotate-per-project'].includes(policy.mode)) throw new Error('voice_registry_selection_policy_invalid');
  if (!['fail', 'derive'].includes(policy.onUnmapped)) throw new Error('voice_registry_on_unmapped_invalid');
  if (!policy.defaultAgentName?.trim()) throw new Error('voice_registry_default_agent_missing');
  if (!Array.isArray(policy.derivePool)) throw new Error('voice_registry_derive_pool_missing');
  for (const id of policy.derivePool) if (!ids.has(id)) throw new Error(`voice_registry_unknown_pool_profile: ${id}`);
  if ((policy.onUnmapped === 'derive' || policy.mode === 'rotate-per-project') && !policy.derivePool.length) throw new Error('voice_registry_derive_pool_empty');
  if (policy.mode === 'fixed' && (!policy.fixedProfileId || !ids.has(policy.fixedProfileId))) throw new Error('voice_registry_fixed_profile_invalid');
  if (!registry.agents || typeof registry.agents !== 'object') throw new Error('voice_registry_agents_missing');
  for (const [name, agent] of Object.entries(registry.agents)) {
    if (!agent?.voiceName?.trim()) throw new Error(`voice_registry_agent_voice_name_missing: ${name}`);
    if (!ids.has(agent.profileId)) throw new Error(`voice_registry_unknown_agent_profile: ${name}`);
    if (agent.engine !== undefined && agent.engine !== 'kokoro_onnx' && agent.engine !== 'kokoro') throw new Error(`voice_registry_agent_engine_invalid: ${name}`);
  }
  if (!Array.isArray(registry.revisionVariants) || !registry.revisionVariants.length) throw new Error('voice_registry_revision_variants_missing');
  if (!registry.release?.promoteVariant) throw new Error('voice_registry_promote_variant_missing');
  return registry;
}

export function voiceRegistry(): VoiceRegistry {
  cached ??= validateVoiceRegistry(JSON.parse(readFileSync(REGISTRY_URL, 'utf8')));
  return cached;
}

function pick(pool: string[], key: string) {
  const index = createHash('sha256').update(key).digest().readUInt32BE(0) % pool.length;
  return pool[index];
}
function profileName(registry: VoiceRegistry, id: string) {
  return registry.profiles.find((profile) => profile.id === id)?.name ?? id;
}

/** Normalizes an agent name to its registry key (lower-case kebab). */
export function agentVoiceKey(agentName: string) {
  return agentName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
}

/**
 * Resolves the narration voice for an agent. Order: explicit profileId, ac3.1 agent card voice, then the registry policy.
 * Unmapped agents fail loudly or derive a stable voice from the agent name, per selectionPolicy.onUnmapped. There is no
 * silent fixed fallback.
 */
export function resolveAgentVoice(input: { agentName?: string; profileId?: string; projectId?: string; agentCard?: AgentCardVoiceSource } = {},
  registry: VoiceRegistry = voiceRegistry()): VoiceResolution {
  const policy = registry.selectionPolicy;
  const ids = new Set(registry.profiles.map((profile) => profile.id));
  const agentName = (input.agentName ?? input.agentCard?.agent_name ?? input.agentCard?.name ?? policy.defaultAgentName).trim();
  if (!agentName) throw new Error('voice_agent_name_missing');
  const key = agentVoiceKey(agentName);
  const mapped = registry.agents[key] ?? registry.agents[agentName];
  const engine: SpeechEngine = mapped?.engine ?? 'kokoro_onnx';
  const done = (profileId: string, resolution: VoiceResolution['resolution'], voiceName?: string): VoiceResolution => {
    if (!ids.has(profileId)) throw new Error(`unknown_voice_profile: ${profileId}`);
    return { agentName, voiceName: voiceName ?? mapped?.voiceName ?? agentName, profileId, engine, resolution };
  };
  if (input.profileId) return done(input.profileId, 'explicit', mapped?.voiceName ?? profileName(registry, input.profileId));
  const cardVoice = input.agentCard?.voice?.voice_id;
  if (cardVoice && ids.has(cardVoice)) return done(cardVoice, 'agent-card');
  if (policy.mode === 'fixed') return done(policy.fixedProfileId!, 'fixed');
  if (policy.mode === 'rotate-per-project') {
    if (!input.projectId) throw new Error('voice_rotate_requires_project_id');
    return done(pick(policy.derivePool, input.projectId), 'rotate-per-project');
  }
  if (mapped) return done(mapped.profileId, 'agent');
  if (policy.onUnmapped === 'fail') throw new Error(`unmapped_agent_voice: ${agentName}`);
  return done(pick(policy.derivePool, key), 'derived', agentName);
}

/** Expands registry revisionVariants ("agent:ENGINE" or "PROFILE:ENGINE") for a resolved agent voice. */
export function configuredRevisionVariants(resolved: VoiceResolution, registry: VoiceRegistry = voiceRegistry()) {
  return registry.revisionVariants.map((item) => item.replace(/^agent(?=:|$)/, resolved.profileId)).join(',');
}

/** Chooses the variant slug to promote: "agent" (the resolved agent voice), "first", or an explicit PROFILE-ENGINE slug. */
export function promotedVariantSlug(variants: { voice: string; engine: string }[], setting: PromoteVariantSetting, agentProfileId?: string) {
  if (!variants.length) throw new Error('revision_requires_variants');
  const slugs = variants.map((variant) => `${variant.voice}-${variant.engine}`);
  if (setting === 'first') return slugs[0];
  if (setting === 'agent') {
    if (!agentProfileId) throw new Error('promote_variant_agent_unresolved');
    const index = variants.findIndex((variant) => variant.voice === agentProfileId);
    if (index < 0) throw new Error(`promote_variant_agent_not_rendered: ${agentProfileId}`);
    return slugs[index];
  }
  if (!slugs.includes(setting)) throw new Error(`promote_variant_not_rendered: ${setting}`);
  return setting;
}
