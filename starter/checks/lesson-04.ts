import { check, finish, same } from './checker.js';

process.env.MOCK = '1';
process.env.POLL_INTERVAL_MS = '20';

const { answerNewQuestions, startReachablePoller } = await import('../src/reachable.js');
const { setLastRunSummary } = await import('../src/agent/context.js');
const { FAKE_NUMBER, inboxChecks, resetFakePhone, sent, textFromHuman } = await import('../src/practice/fake-phone.js');

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

setLastRunSummary({
  prompt: 'Send the notice', decision: 'hold them', total: 12_400, sentNow: 8_266,
  scheduled: 4_134, quietWindow: '23:00–07:00', heldUntilMorning: true, canceled: false,
});

/** A question from the human's phone, some time after the job was done. */
async function questionArrives(): Promise<Date> {
  resetFakePhone();
  const since = new Date();
  await sleep(10);
  textFromHuman('why did you hold them?');
  return since;
}

await check('Step 1: a new question gets an answer', async () => {
  await answerNewQuestions(await questionArrives());
  if (sent.length === 0) return 'Nothing was sent back.';
  if (!sent[0].body.includes('4,134')) return 'The answer should come from answerFollowUp(msg.body).';
  if (sent[0].to !== FAKE_NUMBER) return 'Send the answer to msg.from.';

  const since = await questionArrives();
  textFromHuman('and who was awake?');
  await answerNewQuestions(since);
  return same(sent.length, 2, 'With two questions waiting, the number of answers');
});

await check('Step 1: the same question is never answered twice', async () => {
  const since = await questionArrives();
  await answerNewQuestions(since);
  await answerNewQuestions(since);
  return same(sent.length, 1, 'The number of answers');
});

await check('Step 1: it moves on to newer messages', async () => {
  const since = await questionArrives();
  const next = await answerNewQuestions(since);
  if (next <= since) return 'Set `newest` to the latest msg.dateSent.';
});

await check('Step 2: it keeps checking on its own', async () => {
  const log = console.log;
  console.log = () => {};
  startReachablePoller();
  console.log = log;
  await questionArrives();
  await sleep(200);
  if (sent.length === 0) return 'A question arrived and nothing answered it. Is setInterval() calling answerNewQuestions()?';

  let crashed = false;
  process.once('unhandledRejection', () => (crashed = true));
  const logError = console.error;
  console.error = () => {};
  inboxChecks.failNext = true;
  await sleep(100);
  console.error = logError;
  textFromHuman('still there?');
  await sleep(200);
  if (crashed) return 'One failed check stopped the server. Put try and catch around answerNewQuestions().';
  return same(sent.length, 2, 'After a second question, the number of answers');
});

finish('04');
