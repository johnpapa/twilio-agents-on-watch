#!/usr/bin/env -S npx tsx
/**
 * Whole runs against a stand-in for Twilio, for the things that go wrong with
 * a real phone and a real network. Nothing is sent.
 *
 * Run:  npx tsx src/agent/run.test.ts (from solution/)
 */
process.env.TWILIO_VOICE_NUMBER = '+15550100199';
// Typed the way people write phone numbers. Twilio's replies never look like this.
process.env.PRESENTER_PHONE_NUMBER = '+1 (555) 010-0100';
process.env.POLL_INTERVAL_MS = '20';
process.env.TEXT_REPLY_TIMEOUT_MS = '300';
process.env.CALL_REPLY_TIMEOUT_MS = '300';
delete process.env.MOCK;

const { useTwilioClientForChecks } = await import('../twilio/client.js');
const { initDb, getDb } = await import('../db.js');
const { runWithoutModel } = await import('./no-model.js');
const { buildTools } = await import('./tools.js');

const YOU = '+15550100100';
let texts: string[] = [];
let calls = 0;
let inbox: Record<string, unknown>[] = [];
let nextId = 1;
let onText: (count: number) => void = () => {};
let onCall: () => void = () => {};
let onList: () => void = () => {};

const reply = (body: string | null, from = YOU) =>
  inbox.push({ sid: `SM${nextId++}`, direction: 'inbound', from: `whatsapp:${from}`, body, dateSent: new Date() });

useTwilioClientForChecks({
  messages: Object.assign(() => ({ fetch: async () => ({ status: 'delivered' }) }), {
    create: async ({ body }: { body: string }) => {
      onText(texts.length + 1);
      texts.push(body);
      return { sid: 'SM-out' };
    },
    list: async () => {
      onList();
      return inbox;
    },
  }),
  calls: { create: async () => { calls++; onCall(); return { sid: 'CA-out' }; } },
});

const networkError = (extra: object) => Object.assign(new Error('connection lost'), extra);
const notified = () =>
  (getDb().prepare('SELECT COUNT(*) AS n FROM customers WHERE notified_at IS NOT NULL').get() as { n: number }).n;

let failed = 0;
let passed = 0;
async function test(what: string, body: () => Promise<Record<string, [unknown, unknown]>>) {
  texts = []; calls = 0; inbox = []; onText = () => {}; onList = () => {}; onCall = () => {};
  initDb();
  try {
    for (const [name, [got, want]] of Object.entries(await body())) {
      if (got === want) { passed++; continue; }
      failed++;
      console.error(`FAIL ${what}: ${name} was ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
    }
  } catch (err) {
    failed++;
    console.error(`FAIL ${what}: ${err instanceof Error ? err.message : err}`);
  }
}
const run = () => runWithoutModel('test', 'Send the notice');

await test('a phone number typed with spaces is still heard', async () => {
  onText = (n) => { if (n === 1) reply('send all'); };
  await run();
  return { calls: [calls, 0], notified: [notified(), 12_400] };
});

await test('a stranger can’t decide', async () => {
  onText = (n) => { if (n === 1) reply('send all', '+15550109999'); };
  await run();
  return { calls: [calls, 1], everyone: [notified() < 12_400, true] };
});

await test('a reply with no words, such as a photo, is asked about and never called', async () => {
  onText = (n) => { if (n === 1) reply(''); };
  await run();
  return { calls: [calls, 0], texts: [texts.length, 3], honest: [texts.at(-1)?.startsWith("I couldn't tell"), true] };
});

await test('a dropped connection while waiting is retried', async () => {
  let lists = 0;
  onList = () => { if (++lists === 2) throw networkError({ code: 'ECONNRESET' }); if (lists === 4) reply('send all'); };
  await run();
  return { calls: [calls, 0], notified: [notified(), 12_400] };
});

await test('a refused login while waiting stops the run at once', async () => {
  onList = () => { throw networkError({ status: 401, code: 20003 }); };
  const message = await run().then(() => 'finished', (err: Error) => err.message);
  return { result: [message, 'connection lost'], calls: [calls, 0] };
});

await test('a run still finishes when its last text can’t be sent', async () => {
  onText = (n) => { if (n === 1) reply('send all'); else throw networkError({ status: 500 }); };
  await run();
  return { notified: [notified(), 12_400] };
});

await test('a network that stays down ends in a call, then the safe default', async () => {
  onList = () => { throw networkError({ code: 'ECONNRESET' }); };
  await run();
  return { calls: [calls, 1], everyone: [notified() < 12_400, true] };
});

await test('a call that fails for a moment still leaves time to answer', async () => {
  onCall = () => { reply('send all'); throw networkError({ status: 503 }); };
  await run();
  return { notified: [notified(), 12_400] };
});

await test('a call Twilio refuses is shown, not hidden', async () => {
  onCall = () => { throw networkError({ status: 400, code: 21219 }); };
  const message = await run().then(() => 'finished', (err: Error) => err.message);
  return { result: [message, 'connection lost'] };
});

// With a model in charge, the human's own words decide, not the model's copy.
const options = { toolCallId: 'test', messages: [], context: {} } as never;
await test('a model that misquotes the human can’t wake anyone', async () => {
  const tools = buildTools('test', { prompt: 'x', audience: null, lastDecision: null });
  onText = (n) => { if (n === 1) reply('hold them'); };
  await tools.checkAudience.execute!({}, options);
  await tools.askHuman.execute!({ question: 'Send now, or hold?' }, options);
  await tools.sendTheNotice.execute!({ decision: 'send all' }, options);
  return { everyone: [notified() < 12_400, true] };
});

await test('a model that sends before the human answers has to wait', async () => {
  const tools = buildTools('test', { prompt: 'x', audience: null, lastDecision: null });
  await tools.checkAudience.execute!({}, options);
  const asking = tools.askHuman.execute!({ question: 'Send now, or hold?' }, options);
  const early = await Promise.resolve(tools.sendTheNotice.execute!({ decision: 'hold' }, options))
    .then(() => 'sent', () => 'refused');
  reply('send all');
  await asking;
  await tools.sendTheNotice.execute!({ decision: 'send all' }, options);
  return { early: [early, 'refused'], notified: [notified(), 12_400] };
});

await test('a model that never asked can’t wake anyone', async () => {
  const tools = buildTools('test', { prompt: 'x', audience: null, lastDecision: null });
  await tools.checkAudience.execute!({}, options);
  const message = await Promise.resolve(tools.sendTheNotice.execute!({ decision: 'send all' }, options))
    .then(() => 'sent', () => 'refused');
  return { result: [message, 'refused'], notified: [notified(), 0] };
});

if (failed > 0) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log(`ok — ${passed} assertions passed`);
process.exit(0);
