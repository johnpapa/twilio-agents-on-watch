import { check, finish, same } from './checker.js';
import { xmlProblem } from './xml.js';

// No phone rings. A stand-in for Twilio's client records what your code asks for.
process.env.TWILIO_VOICE_NUMBER = '+15550100199';

const { useTwilioClientForChecks } = await import('../src/twilio/client.js');
const { placeEscalationCall } = await import('../src/twilio/voice.js');

const YOU = '+15550100100';
let created: Record<string, unknown> | undefined;

useTwilioClientForChecks({
  calls: {
    create: async (options: Record<string, unknown>) => {
      created = options;
      return { sid: 'CA-check' };
    },
  },
});

const place = async (question: string) => {
  created = undefined;
  const sid = await placeEscalationCall(YOU, question);
  if (!created) throw new Error('client.calls.create() was never called.');
  return { sid, twiml: String((created as Record<string, unknown>).twiml ?? '').trim() };
};

await check('Step 1: the voice says the question', async () => {
  const { twiml } = await place('Send now, or hold?');
  if (!/^(<\?xml[^>]*\?>\s*)?<Response>[\s\S]*<\/Response>$/.test(twiml)) return 'The TwiML should start with <Response> and end with </Response>.';
  if (!/<Say[^>]*>[\s\S]*Send now, or hold\?[\s\S]*<\/Say>/.test(twiml)) return 'Put ${spoken} inside a <Say>.';
  return xmlProblem(twiml);
});

await check('Step 1: a question with symbols in it is safe to say', async () => {
  const { twiml } = await place('Is 4,136 > 5 & rising?');
  if (!twiml.includes('4136 &gt; 5 &amp; rising')) return 'Use ${spoken}, not ${question}: it has been cleaned up for you.';
});

await check('Step 2: the call goes from your Twilio number to your phone', async () => {
  await place('Hello?');
  const { to, from } = created as Record<string, unknown>;
  return same(to, YOU, '`to`') ?? same(from, '+15550100199', '`from`');
});

await check('Step 2: placeEscalationCall() returns the call sid', async () =>
  same((await place('Hello?')).sid, 'CA-check', 'The return value'),
);

finish('03');
