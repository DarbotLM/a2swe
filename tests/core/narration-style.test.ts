import assert from 'node:assert/strict';
import test from 'node:test';
import { enforceSectionWordLimits, lintNarrationOpening, narrationStyle } from '../../packages/core/src/narration-style.ts';
import { validateGenerationDefaults } from '../../packages/core/src/generation-profile.ts';

test('project roster limits reject overlong narration without truncating source content', () => {
  const sections = [{ sectionId: 'roster', body: 'One grouped portfolio overview.' }];
  enforceSectionWordLimits(sections, { roster: 4 });
  assert.throws(() => enforceSectionWordLimits(sections, { roster: 3 }), /narration_section_word_limit/);
  assert.throws(() => enforceSectionWordLimits(sections, { missing: 4 }), /narration_section_missing/);
  assert.equal(sections[0].body, 'One grouped portfolio overview.');
  assert.throws(() => validateGenerationDefaults({ sectionWordLimits: { roster: 0 } }), /sectionWordLimits/);
  assert.deepEqual(validateGenerationDefaults({ sectionWordLimits: { roster: 40 } }).sectionWordLimits, { roster: 40 });
});

test('stock openers come from config; the shipped config fails them everywhere; warn-existing only warns', () => {
  assert.ok(narrationStyle.bannedOpeners.includes('bottom line'));
  assert.equal(narrationStyle.enforcement, 'error');
  assert.equal(lintNarrationOpening('Bottom line: use Agent 365 as the control plane for one pilot.').errors.length, 1);
  const existing = lintNarrationOpening('Bottom line: use Agent 365 as the control plane for one pilot.', {}, { ...narrationStyle, enforcement: 'warn-existing' });
  assert.equal(existing.matched, 'bottom line');
  assert.equal(existing.errors.length, 0);
  assert.match(existing.warnings[0], /stock_narration_opener/);
});

test('newly authored requests with an opening style fail on a stock opener', () => {
  const request = { narrative: { openingStyle: 'decision-first' as const } };
  const failed = lintNarrationOpening('BOTTOM LINE — pilot Copilot Code first.', request, { ...narrationStyle, enforcement: 'warn-existing' });
  assert.equal(failed.warnings.length, 0);
  assert.match(failed.errors[0], /bottom line/);
  assert.deepEqual(lintNarrationOpening('Pilot Copilot Code for one internal solution before scaling.', request), { warnings: [], errors: [], matched: null });
  assert.equal(lintNarrationOpening('Bottomless demand changes the plan.', request).matched, null, 'only whole-word openers match');
  assert.equal(lintNarrationOpening('In short, ship it.', {}, { ...narrationStyle, enforcement: 'error' }).errors.length, 1);
  assert.equal(lintNarrationOpening('In short, ship it.', request, { ...narrationStyle, enforcement: 'warn' }).errors.length, 0);
});
