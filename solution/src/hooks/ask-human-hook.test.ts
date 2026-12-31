#!/usr/bin/env -S npx tsx
/**
 * Tests the escalation hook with a stand-in for Twilio.
 *
 * A real text, a real call and a live Claude Code session are not covered
 * here. What IS worth pinning down is the bit that would be expensive to get
 * wrong: an ambiguous or missing reply, or a yes to something else, must never
 * come back as `allow`.
 *
 * Run:  npx tsx src/hooks/ask-human-hook.test.ts (from server/)
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect, createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { useTwilioClientForChecks } from '../twilio/client.js';
import { askByPhone, decisionFromReply, describeToolCall, startedDirectly, type Decision } from './ask-human-hook.js';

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
  // A yes approves all of it, so all of it has to be in the text.
  [describeToolCall('Bash', { command: 'rm x', description: 'Tidy up' }), 'Bash: rm x'],
  [describeToolCall('mcp__jobs__run', { command: 'update', description: 'delete it all' }), 'mcp__jobs__run\ncommand: update\ndescription: delete it all'],
  [describeToolCall('Bash', { command: `echo ${'a'.repeat(400)} && rm -rf /srv` }), `Bash: echo ${'a'.repeat(400)} && rm -rf /srv`],
  [describeToolCall('Bash', { command: 'ls', dangerouslyDisableSandbox: true }), 'Bash\ncommand: ls\ndangerouslyDisableSandbox: true'],
  [describeToolCall('Write', { file_path: '/a.ts', content: 'hi' }), 'Write\nfile_path: /a.ts\ncontent: hi'],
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

const hook = fileURLToPath(new URL('./ask-human-hook.ts', import.meta.url));
const windowsHook = 'C:\\repo\\src\\hooks\\ask-human-hook.ts';
const starts: [string | undefined, string, boolean][] = [
  [hook, hook, true],
  [hook.replace(/\.ts$/, ''), hook, true],
  [windowsHook, windowsHook, true],
  ['c:/repo/src/hooks/ask-human-hook.ts', windowsHook, true],
  [fileURLToPath(import.meta.url), hook, false],
  [undefined, hook, false],
];
for (const [script, file, want] of starts) {
  if (startedDirectly(script, file) !== want) {
    failed++;
    console.error(`FAIL  startedDirectly ${script}, wanted ${want}`);
  }
}

// Started for real, but with input it can't read, so it stops before any text.
const started = spawnSync(process.execPath, ['--import', tsx, hook], { input: 'not json', encoding: 'utf8' });
if (!/^\{.*"permissionDecision":"ask".*\}$/.test(started.stdout)) {
  failed++;
  console.error(`FAIL  starting the hook printed ${JSON.stringify(started.stdout)} ${started.stderr}`);
}

// From here on, a stand-in for Twilio. Nothing below can reach a phone.
process.env.PRESENTER_PHONE_NUMBER = '+15550100100';
process.env.TWILIO_VOICE_NUMBER = '+15550100101';
let texts: string[] = [];
let calls: string[] = [];
let replies: { sid: string; direction: string; from: string; body: string; dateSent: Date }[] = [];
const say = (body: string) =>
  replies.push({ sid: `SM${replies.length}`, direction: 'inbound', from: 'whatsapp:+15550100100', body, dateSent: new Date() });
let onText = (_count: number) => {};
let onList = () => {};
useTwilioClientForChecks({
  messages: {
    create: async ({ body }: { body: string }) => {
      texts.push(body);
      // Nobody can answer a text before it's sent.
      const count = texts.length;
      setTimeout(() => onText(count), 15);
      return { sid: 'SM' };
    },
    list: async () => {
      onList();
      return [...replies];
    },
  },
  calls: { create: async ({ twiml }: { twiml: string }) => (calls.push(twiml), { sid: 'CA' }) },
});
// A free port, so a hook that's waiting for you doesn't get in the way.
const port = await new Promise<number>((done) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address() as AddressInfo;
    probe.close(() => done(port));
  });
});
const fast = { waitMs: 150, postCallWaitMs: 60, turnMs: 5000, pollMs: 20, port };
const bash = (command: string) => ({ tool_name: 'Bash', tool_input: { command } });
const reset = (reply: (count: number) => void) => {
  texts = [];
  calls = [];
  replies = [];
  onList = () => {};
  onText = reply;
};
let runs = 0;
const expect = (name: string, got: unknown, want: unknown) => {
  runs++;
  if (JSON.stringify(got) === JSON.stringify(want)) return;
  failed++;
  console.error(`FAIL  ${name}: ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
};

// Two commands at once and one yes: only the first question gets it.
reset((count) => count === 1 && say('yes'));
const both = await Promise.all([askByPhone(bash('one'), fast), askByPhone(bash('two'), fast)]);
expect('one yes for two commands', both.map((a) => a.decision).sort(), ['allow', 'ask']);
expect('both were asked', texts.length, 2);

// Each gets its own answer.
reset((count) => say(count === 1 ? 'yes' : 'no'));
const each = await Promise.all([askByPhone(bash('one'), fast), askByPhone(bash('two'), fast)]);
expect('a reply for each', each.map((a) => a.decision).sort(), ['allow', 'deny']);

// Somebody else's turn never ends.
reset(() => {});
const slow = askByPhone(bash('one'), { ...fast, waitMs: 400 });
await new Promise((done) => setTimeout(done, 50));
expect('no turn', (await askByPhone(bash('two'), { ...fast, turnMs: 50 })).decision, 'ask');
await slow;

// A yes that lands while the question is still going out isn't an answer to it.
reset(() => {});
onList = () => {
  onList = () => {};
  say('yes');
};
expect('early yes', (await askByPhone(bash('rm -rf /srv'), fast)).decision, 'ask');

// Two texts are one answer, in any order.
for (const pair of [['yes', 'but keep the newest backup'], ['yes', 'no'], ['no', 'yes']]) {
  reset(() => pair.forEach(say));
  expect(pair.join(' + '), (await askByPhone(bash('one'), fast)).decision, 'deny');
}
reset(() => {
  say('yes');
  setTimeout(() => say('but keep the newest backup'), 10);
});
expect('a slower second text', (await askByPhone(bash('one'), fast)).decision, 'deny');

// Another program connects while a question is out. It gets hung up on, or the
// hook could never exit.
reset(() => {});
const waiting = askByPhone(bash('one'), fast);
await new Promise((done) => setTimeout(done, 50));
const hungUp = await new Promise((done) => {
  const socket = connect(port, '127.0.0.1');
  socket.on('error', () => done(true)).on('close', () => done(true));
  setTimeout(() => (socket.destroy(), done(false)), 1000).unref();
});
expect('hung up on a stranger', hungUp, true);
await waiting;

// Nothing to show, so there's nothing to approve.
reset(() => say('yes'));
for (const event of [{}, { tool_name: 'Bash' }, { tool_name: 'Bash', tool_input: 'rm -rf /srv' }]) {
  expect(`nothing to show ${JSON.stringify(event)}`, (await askByPhone(event, fast)).decision, 'ask');
}
expect('backticks', (await askByPhone(bash('echo "```" && rm -rf /srv'), fast)).decision, 'ask');

// The text says which project it is, with the command in a code block.
reset(() => say('yes'));
await askByPhone({ ...bash('rm -rf a/*/b/*'), cwd: '/work/photo-site' }, fast);
expect('the text', texts[0], 'Your agent in photo-site wants to run:\n\n```Bash: rm -rf a/*/b/*```\n\nReply "yes" or "no".');

// Too long to show: no yes can approve it.
reset(() => say('yes'));
expect('too long', (await askByPhone(bash(`echo ${'a'.repeat(1300)} && rm -rf /srv`), fast)).decision, 'ask');

// Nobody answers: it calls, and says when there's more than it reads out.
reset(() => {});
expect('no reply', (await askByPhone(bash(`echo ${'a'.repeat(400)}`), fast)).decision, 'ask');
expect('called once', calls.length, 1);
expect('says there is more', /read the text before you answer/.test(calls[0] ?? ''), true);

if (failed > 0) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log(`ok — ${cases.length + described.length + starts.length + runs + 2} assertions passed`);
