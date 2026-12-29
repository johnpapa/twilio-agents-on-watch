#!/usr/bin/env node
// Tests the lesson checks themselves: common wrong answers must fail, and
// right answers written another way must pass. Each case edits a throwaway
// copy of solution/.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { root } from './lessons.mjs';

const ASK = 'src/agent/ask-human.ts';
const TEXTS = 'src/twilio/messaging.ts';
const VOICE = 'src/twilio/voice.ts';
const REACH = 'src/reachable.ts';

// [lesson, what, file, from, to]
const wrong = [
  ['01', 'no sleep between checks', ASK, '    await sleep(intervalMs);\n', ''],
  ['01', 'sleep without await', ASK, 'await sleep(intervalMs)', 'sleep(intervalMs)'],
  ['01', 'a loop that never ends', ASK, 'Date.now() - startedAt < timeoutMs', 'true'],
  ['01', 'a loop that never ends or rests', ASK, /while \(Date[\s\S]*?\n  }\n/, 'while (true) {}\n'],
  ['01', "anyone's reply counts", ASK, '(since, { from })', '(since)'],
  ['01', 'the waits swapped', ASK, /(TEXT|CALL)_WAIT_MS\)/g, (_, w) => `${w === 'TEXT' ? 'CALL' : 'TEXT'}_WAIT_MS)`],
  ['01', 'the call says something else', ASK, 'human.call(question)', "human.call('hello')"],
  ['02', "everyone's texts returned", TEXTS, 'since, opts.from)', 'since)'],
  ['02', 'only one text fetched', TEXTS, 'limit: 50', 'limit: 1'],
  ['02', 'asks from too late', TEXTS, 'oneSecondBefore(since),\n', 'new Date(since.getTime() + 60_000),\n'],
  ['03', 'a bare & in the words', VOICE, 'just texted you.', 'texts & calls you.'],
  ['03', 'a bare < in the words', VOICE, 'just texted you.', 'texted < 1 minute ago.'],
  ['03', 'a <Say> left open', VOICE, "I'm listening.</Say>", "I'm listening."],
  ['03', 'a missing quote', VOICE, '<break time="500ms"/>', '<break time="500ms/>'],
  ['04', 'no try and catch', REACH, /try \{\n([\s\S]*?)\n    \} catch[\s\S]*?\n    \}/, '$1'],
  ['04', 'checks only once', REACH, 'setInterval(', 'setTimeout('],
  ['04', 'only the first text answered', REACH, 'showAnswer(msg, answer);', 'showAnswer(msg, answer); break;'],
  ['04', 'answers the wrong person', REACH, 'sendMessage(msg.from', 'sendMessage(msg.sid'],
];
const right = [
  ['01', 'the answer in another order', ASK, "{ decision: reply, via: 'whatsapp' }", "{ via: 'whatsapp', decision: reply }"],
  ['01', 'sleep first', ASK, /    const replies[\s\S]*?intervalMs\);\n/, '    await sleep(intervalMs);\n    const replies = await listInboundSince(since, { from });\n    if (replies.length > 0) return replies[0];\n'],
  ['02', 'no limit', TEXTS, '    limit: 50,\n', ''],
  ['02', 'the exact start time', TEXTS, 'oneSecondBefore(since),\n', 'since,\n'],
  ['03', 'no trim()', VOICE, '</Response>`.trim()', '</Response>`'],
  ['03', 'an XML header', VOICE, '`\n<Response>', '`<?xml version="1.0" encoding="UTF-8"?>\n<Response>'],
  ['03', 'other words, in single quotes', VOICE, /<Say voice="\$\{VOICE\}">Hi.*?<break time="500ms"\/>/, "<Say voice='${VOICE}'>It&apos;s your agent. "],
];

const cases = [
  ...wrong.map((c) => [...c, false]),
  ...right.map((c) => [...c, true]),
];
let failed = 0;
const queue = cases.map((c, i) => [c, join(root, `.lesson-test-${i}`)]);
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
  for (let next; (next = queue.shift()); ) await runCase(...next);
}));
console.log(failed ? `\n${failed} of ${cases.length} failed` : `ok — ${cases.length} right and wrong answers judged correctly`);
process.exit(failed ? 1 : 0);

async function runCase([lesson, what, file, from, to, shouldPass], copy) {
  rmSync(copy, { recursive: true, force: true });
  try {
    cpSync(join(root, 'solution'), copy, { recursive: true, filter: (p) => !/[\\/](node_modules|data)$/.test(p) });
    const nested = join(root, 'solution', 'node_modules');
    if (existsSync(nested)) symlinkSync(nested, join(copy, 'node_modules'), 'junction');

    const path = join(copy, file);
    const before = readFileSync(path, 'utf8');
    const after = before.replace(from, to);
    if (after === before) return report(false, lesson, what, 'This test no longer matches the code. Update it.');
    writeFileSync(path, after);

    const { code, output } = await npmCheck(lesson, copy);
    const ok = shouldPass ? code === 0 : code === 1 && /✗|never finished/.test(output);
    report(ok, lesson, what, `should ${shouldPass ? 'pass' : 'fail'}:\n${output}`);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

function report(ok, lesson, what, detail) {
  if (ok) return;
  failed++;
  console.error(`✗ Lesson ${lesson}, ${what}: ${detail}`);
}

function npmCheck(lesson, project) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [join(root, 'tools/check.mjs'), lesson], {
      env: { ...process.env, CHECK_PROJECT: project, CHECK_TIMEOUT_MS: '15000' },
    });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => resolve({ code, output }));
  });
}
