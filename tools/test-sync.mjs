#!/usr/bin/env node
// sync-starter must never delete a file it doesn't know, touch .env, or put an
// answer where a TODO should be. Runs on a throwaway copy.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './lessons.mjs';

const copy = mkdtempSync(join(tmpdir(), 'sync-test-'));
const at = (file) => join(copy, file);
const read = (file) => readFileSync(at(file), 'utf8');
try {
  for (const name of ['solution', 'starter', 'tools', ...readdirSync(root).filter((f) => /^\d\d-/.test(f))]) {
    cpSync(join(root, name), at(name), { recursive: true, filter: (p) => !/[\\/](node_modules|data)$/.test(p) });
  }
  const lesson = 'src/agent/ask-human.ts';
  const todo = read(`starter/${lesson}`);
  writeFileSync(at('starter/.env'), 'MINE');
  writeFileSync(at('solution/.env'), 'NOT MINE');
  writeFileSync(at('starter/NOTES.md'), 'my notes');
  writeFileSync(at(`solution/${lesson}`), read(`solution/${lesson}`).replace('Lesson 01, step 1:', 'Lesson 01, step 1: renamed'));

  const { status, stderr } = spawnSync(process.execPath, [at('tools/sync-starter.mjs')], { encoding: 'utf8' });
  const problems = [
    status !== 1 && 'It should fail and say what needs doing by hand.',
    !stderr.includes('NOTES.md') && "It didn't mention the extra file.",
    !existsSync(at('starter/NOTES.md')) && 'It deleted an extra file.',
    read('starter/.env') !== 'MINE' && 'It changed starter/.env.',
    read(`starter/${lesson}`) !== todo && 'It wrote an answer over a TODO.',
  ].filter(Boolean);
  if (problems.length > 0) {
    console.error(`FAIL sync-starter\n${problems.join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log('ok — sync-starter leaves your own files and the TODOs alone');
  }
} finally {
  rmSync(copy, { recursive: true, force: true });
}
