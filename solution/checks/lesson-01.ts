import { check, finish, same, within } from './checker.js';

// The pretend phone, sped up. Set before the app's code loads and reads them.
process.env.MOCK = '1';
process.env.TEXT_REPLY_TIMEOUT_MS = '400';
process.env.CALL_REPLY_TIMEOUT_MS = '1200';
process.env.POLL_INTERVAL_MS = '20';

const { askHuman, pollForReply, SAFE_DEFAULT } = await import('../src/agent/ask-human.js');
const { connectToHuman } = await import('../src/agent/human.js');
const { FAKE_NUMBER, inboxChecks, resetFakePhone, sendMessage, sent, textFromHuman } = await import('../src/practice/fake-phone.js');

const STUCK = 'It never stopped waiting. Does your loop end when timeoutMs runs out?';
const poll = () =>
  within(
    3_000,
    pollForReply({ from: FAKE_NUMBER, since: new Date(), timeoutMs: 300, intervalMs: 20 }),
    STUCK,
  );

await check('Step 1: waiting picks up a reply that arrives late', async () => {
  resetFakePhone({ answersTextAfter: 120 });
  const since = new Date();
  await sendMessage(FAKE_NUMBER, 'a question');
  textFromHuman('send all', 0, '+15550109999');
  const reply = await within(
    3_000,
    pollForReply({ from: FAKE_NUMBER, since, timeoutMs: 1_000, intervalMs: 20 }),
    STUCK,
  );
  if (reply?.body === 'send all') return 'It took a reply from a stranger. Pass { from } to listInboundSince().';
  return same(reply?.body, 'hold them', 'The reply');
});

await check('Step 1: waiting gives up when time runs out', async () => {
  resetFakePhone();
  const started = Date.now();
  const reply = await poll();
  if (reply !== null) return `It should return null when nobody replies, but it returned ${JSON.stringify(reply)}.`;
  if (Date.now() - started < 250) return 'It gave up too early. Keep checking until timeoutMs has passed.';
  if (inboxChecks.count > 40) return 'It checks again without resting. Is there an `await sleep(intervalMs)` in your loop?';
});

const ask = () => within(5_000, askHuman('Send now, or hold?', connectToHuman('check')), STUCK);
const kinds = () => sent.map((s) => s.kind);

await check('Step 2: a reply to the text means no call', async () => {
  resetFakePhone({ answersTextAfter: 100 });
  const answer = await ask();
  return same(answer, { decision: 'hold them', via: 'whatsapp' }, 'The answer') ?? same(kinds(), ['text'], 'What was sent');
});

await check('Step 2: no reply means a call, then the answer is used', async () => {
  resetFakePhone({ answersCallAfter: 800 });
  const answer = await ask();
  return (
    same(kinds(), ['text', 'call'], 'What was sent') ??
    same(sent[1].body, 'Send now, or hold?', 'The question in the call') ??
    same(answer, { decision: 'hold them', via: 'whatsapp-after-call' }, 'The answer')
  );
});

await check('Step 2: no answer at all means the safe default', async () => {
  resetFakePhone({ answersCallAfter: null });
  const answer = await ask();
  return (
    same(kinds(), ['text', 'call'], 'What was sent') ??
    same(answer, { decision: SAFE_DEFAULT, via: 'timeout' }, 'The answer')
  );
});

finish('01');
