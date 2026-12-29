#!/usr/bin/env node
// Keeps starter/ in step with solution/. Edit solution/, then run
// `npm run sync-starter`. Every file is copied across except the inside of
// the "#region Lesson ..." blocks, where the starter keeps its own TODOs. The
// answers in the lesson READMEs are filled in from the same blocks.
//
// `--check` changes nothing and fails if the two have drifted. CI runs that.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { regions, root, withRegions } from './lessons.mjs';

const checkOnly = process.argv.includes('--check');
const solution = join(root, 'solution');
const starter = join(root, 'starter');

// Each project's own, never compared.
const OWN = [/^README\.md$/, /^package\.json$/, /^data\//, /^node_modules\//, /^\.env/, /(^|\/)\.DS_Store$/];
// Finished extras that learners don't need in front of them.
const SOLUTION_ONLY = [/^src\/hooks\//, /^src\/voice-check\.ts$/, /\.test\.ts$/];

const problems = [];
const wanted = new Set();

for (const file of files(solution)) {
  if (SOLUTION_ONLY.some((p) => p.test(file))) continue;
  wanted.add(file);

  const source = readFileSync(join(solution, file), 'utf8');
  const target = join(starter, file);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
  const todos = new Map(regions(current ?? '').map((r) => [r.label, r.body]));

  let missing = false;
  const next = withRegions(source, ({ label, body }) => {
    const todo = todos.get(label);
    if (todo === undefined) {
      missing = true;
      problems.push(`starter/${file} has no TODO block for "${label}". Add one by hand.`);
      return body;
    }
    if (todo === body) problems.push(`starter/${file} gives away the answer to "${label}".`);
    return todo;
  });

  // Writing it now would put the answer where the TODO should be.
  if (missing && current !== null) continue;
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
  // It may be somebody's notes, so this never deletes it.
  problems.push(`starter/${file} isn't in solution/. Delete it by hand if nobody needs it.`);
}

// "<!-- answer: Lesson 01, step 1 -->" in a README is followed by a code
// block. Its contents come from the solution, so the two can't disagree.
const answers = new Map(
  [...wanted]
    .filter((f) => f.endsWith('.ts'))
    .flatMap((f) => regions(readFileSync(join(solution, f), 'utf8')))
    .map((r) => [r.label.split(':')[0], r.body]),
);
const used = new Set();
for (const folder of readdirSync(root).filter((f) => /^\d\d-/.test(f))) {
  const path = join(root, folder, 'README.md');
  const text = readFileSync(path, 'utf8');
  const next = text.replace(/(<!-- answer: (.+?) -->\n+```ts\n)[\s\S]*?(```)/g, (all, open, name, close) => {
    used.add(name);
    if (answers.has(name)) return open + answers.get(name) + close;
    problems.push(`${folder}/README.md asks for "${name}", which isn't in solution/.`);
    return all;
  });
  if (next === text) continue;
  if (checkOnly) problems.push(`An answer in ${folder}/README.md doesn't match solution/.`);
  else {
    writeFileSync(path, next);
    console.log(`updated ${folder}/README.md`);
  }
}
for (const name of answers.keys()) {
  if (!used.has(name)) problems.push(`No lesson README shows the answer to "${name}".`);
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
