import { afterEach, beforeEach } from 'node:test';

// These suites supply fake SDK sessions. A developer's live CLI configuration
// must not select a process or prevent construction of their offline bridge.
const keys = ['A2SWE_COPILOT_CLI', 'COPILOT_CLI_PATH', 'A2SWE_DESKTOP_CHANNEL'] as const;
let original: Partial<Record<typeof keys[number], string>>;

beforeEach(() => {
  original = {};
  for (const key of keys) {
    original[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of keys) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
});
