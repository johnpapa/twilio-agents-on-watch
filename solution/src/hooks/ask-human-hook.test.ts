#!/usr/bin/env -S npx tsx
/**
 * Tests the pure decision logic of the escalation hook.
 *
 * The Twilio round trip and the live Claude Code invocation are not covered
 * here -- both need real credentials and a real agent session. What IS worth
 * pinning down is the bit that would be expensive to get wrong: an ambiguous
 * or missing reply must never come back as `allow`.
 *
 * Run:  npx tsx src/hooks/ask-human-hook.test.ts (from server/)
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decisionFromReply, describeToolCall, type Decision } from './ask-human-hook.js';

const cases: [string | null | undefined, Decision][] = [
  ['yes', 'allow'],
  ['Yes', 'allow'],
  ['  ok  ', 'allow'],
  ['go', 'allow'],
  ['ship it', 'allow'],
  ['approved', 'allow'],
  ['yep', 'allow'],
  ['Yes!', 'allow'],
  ['yes, do it', 'allow'],
  ['ok, go ahead', 'allow'],
  ['yes please', 'allow'],
  ['Yes 👍', 'allow'],
  ['no', 'deny'],
  ['NO', 'deny'],
  ['stop', 'deny'],
  ["don't", 'deny'],
  ['abort', 'deny'],
  ['nope', 'deny'],
  // Anything we can't read as a clear yes must not be treated as one.
  ['what does it do?', 'deny'],
  ['maybe later', 'deny'],
  ['yolo', 'deny'],
  // A yes with a condition isn't a yes to the command as written.
  ['yes, but keep the newest backup', 'deny'],
  ['ok but not the database', 'deny'],
  ['yes except staging', 'deny'],
  ['go tomorrow', 'deny'],
  ['okay, what does it do?', 'deny'],
  ['yes?', 'deny'],
  ['yes 👎', 'deny'],
  ['yes, пока нет', 'deny'],
  ['please', 'deny'],
  // Silence falls back to Claude Code's own prompt, never to allow.
  [null, 'ask'],
  [undefined, 'ask'],
  ['', 'ask'],
];

let failed = 0;
for (const [input, want] of cases) {
  const got = decisionFromReply(input);
  if (got !== want) {
    failed++;
    console.error(`FAIL  ${JSON.stringify(input)} -> ${got}, wanted ${want}`);
  }
}

const described = [
  [describeToolCall('Bash', { command: 'rm -rf build/' }), 'Bash: rm -rf build/'],
  [describeToolCall('Edit', { file_path: '/srv/app/db.ts' }), 'Edit: /srv/app/db.ts'],
  [describeToolCall('Unknown', {}), 'Unknown'],
];
for (const [got, want] of described) {
  if (got !== want) {
    failed++;
    console.error(`FAIL  describeToolCall -> ${got}, wanted ${want}`);
  }
}

// Claude Code reads the hook's stdout as JSON. Anything printed while .env loads
// lands in front of it, and the answer is ignored. This only loads .env, so it
// can't send a text.
const dir = mkdtempSync(join(tmpdir(), 'hook-env-'));
writeFileSync(join(dir, '.env'), 'HOOK_ENV_TEST=1\n');
const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;
const env = fileURLToPath(new URL('../env.ts', import.meta.url));
const loaded = spawnSync(process.execPath, ['--import', tsx, env], { cwd: dir, encoding: 'utf8' });
rmSync(dir, { recursive: true, force: true });
if (loaded.status !== 0 || loaded.stdout !== '') {
  failed++;
  console.error(`FAIL  loading .env printed ${JSON.stringify(loaded.stdout)} ${loaded.stderr}`);
}

if (failed > 0) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log(`ok — ${cases.length + described.length + 1} assertions passed`);
