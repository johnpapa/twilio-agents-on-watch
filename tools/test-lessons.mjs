#!/usr/bin/env node
// Takes the course, start to finish, the way a learner would. On a throwaway
// copy of starter/: each lesson's check must fail before that lesson is done,
// and pass once its blocks are filled in, with earlier lessons still passing.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessons, regions, root, withRegions } from './lessons.mjs';

// Inside the repo, so the copy still finds the root node_modules.
const copy = join(root, '.lesson-test');
rmSync(copy, { recursive: true, force: true });
cpSync(join(root, 'starter'), copy, {
  recursive: true,
  filter: (path) => !/[\\/](node_modules|data)$/.test(path),
});
const nested = join(root, 'starter', 'node_modules');
if (existsSync(nested)) symlinkSync(nested, join(copy, 'node_modules'), 'junction');

const sources = readdirSync(join(copy, 'src'), { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.ts'));

let failed = false;
const report = (ok, text, output = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${text}`);
  if (!ok) {
    failed = true;
    console.log(output);
  }
};

typecheck('the untouched starter');
for (const [index, lesson] of lessons.entries()) {
  console.log(`\nLesson ${lesson.id}`);
  const before = check(lesson.id);
  // A crash isn't good enough: a learner has to see which step to do next.
  report(
    before.status === 1 && before.output.includes('✗') && before.output.includes('Not yet.'),
    'its check says what is missing before the lesson is done',
    before.output,
  );

  finish(lesson.id);
  typecheck('the starter after this lesson');
  for (const done of lessons.slice(0, index + 1)) {
    const after = check(done.id);
    report(after.status === 0, `lesson ${done.id}'s check passes`, after.output);
  }
}

console.log('');
report(
  sources.every((f) => read(copy, f) === read(join(root, 'solution'), f)),
  'the finished starter is the same as solution/',
);

rmSync(copy, { recursive: true, force: true });
process.exit(failed ? 1 : 0);

function read(dir, file) {
  return readFileSync(join(dir, 'src', file), 'utf8');
}

function finish(id) {
  for (const file of sources) {
    const answers = new Map(regions(read(join(root, 'solution'), file)).map((r) => [r.label, r.body]));
    const text = read(copy, file);
    const next = withRegions(text, (r) => (r.lesson === id ? answers.get(r.label) : r.body));
    if (next !== text) writeFileSync(join(copy, 'src', file), next);
  }
}

function run(args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd: copy, encoding: 'utf8' });
  return { status, output: `${stdout}${stderr}` };
}

function check(id) {
  return run(['--disable-warning=ExperimentalWarning', '--import', 'tsx', `checks/lesson-${id}.ts`]);
}

function typecheck(what) {
  const { status, stdout, stderr } = spawnSync('npx', ['tsc', '--noEmit'], {
    cwd: copy,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  report(status === 0, `${what} type-checks`, `${stdout}${stderr}`);
}
