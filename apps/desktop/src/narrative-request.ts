import type {
  BobCharacterDefinition,
  BobNarrativeVariantInput,
  BobSpeechConfig,
  BobRoleVoice,
} from "../../../packages/core/src/contracts.generated.ts";

export const NARRATIVE_TONE_OPTIONS = [
  { id: "deadpan-corporate", label: "Deadpan corporate" },
  { id: "dry", label: "Dry" },
  { id: "warm", label: "Warm" },
  { id: "curious", label: "Curious" },
  { id: "neutral", label: "Neutral" },
] as const satisfies readonly {
  id: NonNullable<BobNarrativeVariantInput["tone"]>;
  label: string;
}[];
export const ORIGINAL_NARRATIVE_PACK = "a2swe-original-office-v1";
export const NEW_NARRATIVE_DEFAULTS = {
  enabled: true,
  mode: "all",
  stylePreset: "deadpan-corporate",
  reviewRequired: true,
  demoPolicy: "authentic-only",
  durationTargetSeconds: 30,
  characterPackId: ORIGINAL_NARRATIVE_PACK,
  tone: "deadpan-corporate",
  storyboardStyle: "cutout-office",
} satisfies BobNarrativeVariantInput;

/** A voice profile as listed by the backend; agents names the registry agents (voice-profiles.json agents) mapped to it. */
export type AgentVoiceProfile = { id: string; agents?: string[] };
/** Resolves an agent's registered voice from the listed profiles. Empty when the registry maps no voice to that agent. */
export function agentVoiceProfileId(profiles: AgentVoiceProfile[], agentName: string): string {
  return profiles.find((profile) => profile.agents?.includes(agentName))?.id ?? "";
}
export function originalNarrativeCast(profiles: AgentVoiceProfile[] = []): BobCharacterDefinition[] {
  return [
    {
      characterId: "narrator",
      name: "Narrator",
      role: "narrator",
      voiceProfileId: agentVoiceProfileId(profiles, "narrator"),
      wardrobeLabel: "Narrator",
      designOrigin: "original",
      designAssetId: null,
    },
    {
      characterId: "rae",
      name: "Rae",
      role: "lead",
      voiceProfileId: agentVoiceProfileId(profiles, "rae"),
      wardrobeLabel: "Team",
      designOrigin: "original",
      designAssetId: null,
    },
    {
      characterId: "quinn",
      name: "Quinn",
      role: "guide",
      voiceProfileId: agentVoiceProfileId(profiles, "quinn"),
      wardrobeLabel: "Guide",
      designOrigin: "original",
      designAssetId: null,
    },
  ];
}

/** The exact authored narrative payload used by NewProject, separate from legacy omission. */
type NarrativeRequestDraft = Omit<
  BobNarrativeVariantInput,
  "cast" | "speech"
> & {
  cast?: BobCharacterDefinition[];
  speech?: Omit<BobSpeechConfig, "roleVoices"> & {
    roleVoices?: BobRoleVoice[];
  };
};
export function newProjectNarrativeRequest(
  overrides: NarrativeRequestDraft = {},
  profiles: AgentVoiceProfile[] = [],
): BobNarrativeVariantInput {
  if (overrides.enabled === false) return { enabled: false, mode: "classic" };
  const cast = overrides.cast ?? originalNarrativeCast(profiles);
  const unmapped = cast.filter((character) => !character.voiceProfileId).map((character) => character.characterId);
  if (unmapped.length) throw new Error(`unmapped_agent_voice: ${unmapped.join(", ")}`);
  return {
    ...NEW_NARRATIVE_DEFAULTS,
    ...overrides,
    cast,
    speech: overrides.speech ?? {
      provider: "kokoro_onnx",
      roleVoices: cast.map((character) => ({
        speakerId: character.characterId,
        voiceProfileId: character.voiceProfileId,
      })),
      voiceClone: false,
    },
  } as BobNarrativeVariantInput;
}
