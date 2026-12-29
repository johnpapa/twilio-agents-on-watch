#!/usr/bin/env node
// Checks your work in starter/. `npm run check 2` checks lesson 02;
// `npm run check` checks every lesson and shows how far you've got.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { lessons, root } from './lessons.mjs';

const asked = process.argv[2];
const chosen = asked ? lessons.filter((l) => l.id === asked.padStart(2, '0')) : lessons;
if (chosen.length === 0) {
  console.error(`There's no check for lesson "${asked}". Try: npm run check 1`);
  process.exit(1);
}

const project = process.env.CHECK_PROJECT ?? 'starter';
let passed = 0;
for (const lesson of chosen) {
  console.log(`\nLesson ${lesson.id}: ${lesson.title}`);
  const { status } = spawnSync(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', '--import', 'tsx', `checks/lesson-${lesson.id}.ts`],
    { cwd: join(root, project), stdio: 'inherit' },
  );
  if (status === 0) passed++;
}

if (!asked) {
  console.log(`\n${passed} of ${chosen.length} lessons done.`);
  if (passed === chosen.length) {
    console.log('🏆 That\'s the whole course. Your agent texts, calls, and stays reachable.');
  }
}
console.log('');
process.exit(passed === chosen.length ? 0 : 1);
