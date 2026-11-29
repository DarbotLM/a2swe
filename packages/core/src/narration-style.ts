import { readFileSync } from 'node:fs';

export interface NarrationStyle {
  schemaVersion: string;
  defaultOpeningStyle: 'decision-first' | 'question' | 'context-first' | 'story';
  bannedOpeners: string[];
  /** warn-existing: warn on historical content, fail on requests which opt into narrative.openingStyle; error: fail everywhere; warn: only warn. */
  enforcement: 'warn-existing' | 'warn' | 'error';
}
export const narrationStyle: NarrationStyle = JSON.parse(readFileSync(new URL('../../../library/assets/narration-style.json', import.meta.url), 'utf8'));
export type NarrationStyleRequest = { narrative?: { openingStyle?: NarrationStyle['defaultOpeningStyle'] } };
export interface OpenerLint { warnings: string[]; errors: string[]; matched: string | null }

export function enforceSectionWordLimits(sections: { sectionId: string; body: string }[], limits: Record<string, number> = {}): void {
  for (const [id, limit] of Object.entries(limits)) {
    const section = sections.find((item) => item.sectionId === id);
    if (!section) throw new Error(`narration_section_missing: ${id}`);
    const count = section.body.trim().split(/\s+/u).filter(Boolean).length;
    if (count > limit) throw new Error(`narration_section_word_limit: ${id} has ${count} words; limit ${limit}. Summarize the spoken section and preserve the full roster in evidence or speaker notes.`);
  }
}

function words(text: string) {
  return text.toLowerCase().normalize('NFKC').replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
}
/** Tests only the first spoken words. The shipped config uses error: every project summary opens with its own decision, not a stock label. */
export function lintNarrationOpening(narration: string, request: NarrationStyleRequest = {}, style: NarrationStyle = narrationStyle): OpenerLint {
  const opening = words(narration);
  const matched = style.bannedOpeners.find((value) => { const prefix = words(value); return opening === prefix || opening.startsWith(prefix + ' '); }) ?? null;
  if (!matched) return { warnings: [], errors: [], matched: null };
  const message = `stock_narration_opener: "${matched}"; lead with the decision in the agent's own words, not a stock label (library/assets/narration-style.json).`;
  const fail = style.enforcement === 'error' || (style.enforcement === 'warn-existing' && !!request.narrative?.openingStyle);
  return { warnings: fail ? [] : [message], errors: fail ? [message] : [], matched };
}
