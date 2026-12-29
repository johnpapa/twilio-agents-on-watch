#!/usr/bin/env node
// Checks your work in starter/. `npm run check 2` checks lesson 02;
// `npm run check` checks every lesson and shows how far you've got.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { lessons, root } from './lessons.mjs';

const asked = process.argv[2];
const chosen = asked ? lessons.filter((l) => l.id === asked.padStart(2, '0')) : lessons;
if (chosen.length === 0) {
  console.error(`There's no check for lesson "${asked}". Try: npm run check 1`);
  process.exit(1);
}

const project = process.env.CHECK_PROJECT ?? 'starter';
const LIMIT_MS = Number(process.env.CHECK_TIMEOUT_MS) || 60_000;
let passed = 0;
for (const lesson of chosen) {
  console.log(`\nLesson ${lesson.id}: ${lesson.title}`);
  const { status, error } = spawnSync(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', '--import', 'tsx', `checks/lesson-${lesson.id}.ts`],
    { cwd: resolve(root, project), stdio: 'inherit', timeout: LIMIT_MS, killSignal: 'SIGKILL' },
  );
  if (status === 0) passed++;
  if (error?.code === 'ETIMEDOUT') {
    console.log('  ✗ The check never finished. Look for a loop that never ends, or one with no `await` in it.');
  }
}

if (!asked) {
  console.log(`\n${passed} of ${chosen.length} lessons done.`);
  if (passed === chosen.length) {
    console.log('🏆 That\'s the whole course. Your agent texts, calls, and stays reachable.');
  }
}
console.log('');
process.exit(passed === chosen.length ? 0 : 1);
