#!/usr/bin/env node
// Keeps starter/ in step with solution/. Edit solution/, then run
// `npm run sync-starter`. Every file is copied across except the inside of
// the "#region Lesson ..." blocks, where the starter keeps its own TODOs.
//
// `--check` changes nothing and fails if the two have drifted. CI runs that.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { regions, root, withRegions } from './lessons.mjs';

const checkOnly = process.argv.includes('--check');
const solution = join(root, 'solution');
const starter = join(root, 'starter');

// Each project's own, never compared.
const OWN = [/^README\.md$/, /^package\.json$/, /^data\//, /^node_modules\//];
// Finished extras that learners don't need in front of them.
const SOLUTION_ONLY = [/^src\/hooks\//, /\.test\.ts$/];

const problems = [];
const wanted = new Set();

for (const file of files(solution)) {
  if (SOLUTION_ONLY.some((p) => p.test(file))) continue;
  wanted.add(file);

  const source = readFileSync(join(solution, file), 'utf8');
  const target = join(starter, file);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
  const todos = new Map(regions(current ?? '').map((r) => [r.label, r.body]));

  const next = withRegions(source, ({ label, body }) => {
    const todo = todos.get(label);
    if (todo === undefined) {
      problems.push(`starter/${file} has no TODO block for "${label}". Add one by hand.`);
      return body;
    }
    if (todo === body) problems.push(`starter/${file} gives away the answer to "${label}".`);
    return todo;
  });

  if (next === current) continue;
  if (checkOnly) {
    problems.push(`starter/${file} is out of step with solution/${file}.`);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, next);
    console.log(`updated starter/${file}`);
  }
}

for (const file of files(starter)) {
  if (wanted.has(file)) continue;
  if (checkOnly) {
    problems.push(`starter/${file} isn't in solution/.`);
  } else {
    rmSync(join(starter, file));
    console.log(`removed starter/${file}`);
  }
}

const versions = (dir) => {
  const { dependencies, devDependencies, engines } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  return JSON.stringify({ dependencies, devDependencies, engines });
};
if (versions(solution) !== versions(starter)) {
  problems.push('starter/package.json and solution/package.json list different versions.');
}

if (problems.length > 0) {
  console.error(`\n${problems.join('\n')}\n`);
  if (checkOnly) console.error('Run `npm run sync-starter` to fix what can be fixed automatically.\n');
  process.exit(1);
}
console.log('starter/ and solution/ are in step.');

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/'))
    .filter((f) => !OWN.some((p) => p.test(f)));
}
