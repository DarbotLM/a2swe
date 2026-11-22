import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
// @ts-expect-error plain JavaScript launcher without declarations
import { parseEnginesRange, satisfiesEngines } from '../../packages/core/bin/a2swe.mjs';

test('launcher accepts open-ended and bounded engines ranges', () => {
  const open = parseEnginesRange('>=26.0.0');
  assert.deepEqual(open, { min: [26, 0, 0], max: null });
  assert.equal(satisfiesEngines('v26.13.0', open), true);
  assert.equal(satisfiesEngines('v40.0.0', open), true);
  assert.equal(satisfiesEngines('v25.9.9', open), false);
  const bounded = parseEnginesRange('>=24.1.0 <27');
  assert.equal(satisfiesEngines('v24.1.0', bounded), true);
  assert.equal(satisfiesEngines('v26.99.0', bounded), true);
  assert.equal(satisfiesEngines('v27.0.0', bounded), false);
  assert.equal(satisfiesEngines('v24.0.9', bounded), false);
  assert.equal(satisfiesEngines('not-a-version', open), false);
  for (const bad of ['^26.0.0', '>=26.0.0 <25', '', '26']) assert.throws(() => parseEnginesRange(bad), /unsupported_engines_range/);
});

test('repository engines range parses and the launcher starts the CLI', () => {
  const launcher = fileURLToPath(new URL('../../packages/core/bin/a2swe.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [launcher, 'voice-profiles'], { encoding: 'utf8', timeout: 60_000 });
  assert.doesNotMatch(result.stderr, /unsupported_engines_range/);
  if (result.status === 0) assert.ok(Array.isArray(JSON.parse(result.stdout).profiles));
  else assert.match(result.stderr, /node_version_unsupported/);
});
