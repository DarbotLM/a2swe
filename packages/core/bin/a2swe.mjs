#!/usr/bin/env node
// Runs the a2swe core CLI on a supported Node. Plain JavaScript so any Node can parse it: the current runtime is used when it satisfies
// the repository engines range, otherwise A2SWE_NODE (the same override the desktop host honors); anything else fails with a clear error.
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const version3 = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?$/;
const triple = (text) => {
  const match = version3.exec(text.trim().replace(/^v/, ''));
  return match ? match.slice(1, 4).map((part) => Number(part ?? 0)) : null;
};
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Parses ">=MIN" with an optional exclusive "<MAX" upper bound (MAJOR, MAJOR.MINOR or MAJOR.MINOR.PATCH); open-ended ranges are valid. */
export function parseEnginesRange(range) {
  const match = /^>=\s*(\d+(?:\.\d+){0,2})(?:\s+<\s*(\d+(?:\.\d+){0,2}))?$/.exec(String(range ?? '').trim());
  if (!match) throw new Error(`unsupported_engines_range: ${range}`);
  const min = triple(match[1]);
  const max = match[2] === undefined ? null : triple(match[2]);
  if (max && compare(max, min) <= 0) throw new Error(`unsupported_engines_range: ${range}`);
  return { min, max };
}

export function satisfiesEngines(version, bounds) {
  const actual = triple(String(version));
  if (!actual) return false;
  return compare(actual, bounds.min) >= 0 && (bounds.max === null || compare(actual, bounds.max) < 0);
}

function main() {
  const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
  const range = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).engines.node;
  const bounds = parseEnginesRange(range);
  if (satisfiesEngines(process.version, bounds)) return import(pathToFileURL(cli).href);
  const override = process.env.A2SWE_NODE;
  const probe = override ? spawnSync(override, ['--version'], { encoding: 'utf8' }) : null;
  if (!override || probe.status !== 0 || !satisfiesEngines(probe.stdout, bounds)) {
    console.error(JSON.stringify({ error: `node_version_unsupported: a2swe requires Node ${range}; found ${process.version}`
      + `${override ? ` and A2SWE_NODE ${probe?.stdout?.trim() || 'unavailable'}` : ''}. Install a supported Node or set A2SWE_NODE to one.` }));
    process.exit(1);
  }
  const result = spawnSync(override, [cli, ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}

const self = fileURLToPath(import.meta.url);
const invoked = process.argv[1] ? (() => { try { return realpathSync(process.argv[1]); } catch { return process.argv[1]; } })() : '';
if (invoked === self || invoked === realpathSync(self)) await main();
