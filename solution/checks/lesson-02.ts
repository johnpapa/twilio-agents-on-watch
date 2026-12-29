import { check, finish, same } from './checker.js';

// Nothing is sent. A stand-in for Twilio's client records what your code asks for.
process.env.TWILIO_WHATSAPP_NUMBER = '+14155238886';

const { useTwilioClientForChecks } = await import('../src/twilio/client.js');
const { sendMessage, listInboundSince } = await import('../src/twilio/messaging.js');

const YOU = '+15550100100';
const SANDBOX = 'whatsapp:+14155238886';
const since = new Date('2030-01-01T12:00:00Z');
const at = (seconds: number) => new Date(since.getTime() + seconds * 1000);

let created: Record<string, unknown> | undefined;
let listed: Record<string, unknown> | undefined;

useTwilioClientForChecks({
  messages: {
    create: async (options: Record<string, unknown>) => {
      created = options;
      return { sid: 'SM-check' };
    },
    list: async (options: Record<string, unknown>) => {
      listed = options;
      const inbox = [
        { sid: 'SM4', direction: 'inbound', from: 'whatsapp:+15550109999', body: 'a stranger', dateSent: at(30) },
        { sid: 'SM3', direction: 'inbound', from: `whatsapp:${YOU}`, body: 'second', dateSent: at(20) },
        { sid: 'SM2', direction: 'inbound', from: `whatsapp:${YOU}`, body: 'hold them', dateSent: at(10) },
        { sid: 'SM1', direction: 'outbound-api', from: SANDBOX, body: 'ours', dateSent: at(5) },
      ];
      return inbox.slice(0, (options.limit as number | undefined) ?? inbox.length);
    },
  },
});

await check('Step 3: sendMessage() sends your words over WhatsApp', async () => {
  await sendMessage(YOU, 'Hello');
  if (!created) return 'client.messages.create() was never called.';
  return (
    same(created.to, `whatsapp:${YOU}`, '`to`') ??
    same(created.from, SANDBOX, '`from`') ??
    same(created.body, 'Hello', '`body`')
  );
});

await check('Step 3: sendMessage() returns the message sid', async () =>
  same(await sendMessage(YOU, 'Hello'), 'SM-check', 'The return value'),
);

await check('Step 4: listInboundSince() asks for messages to the Sandbox number', async () => {
  await listInboundSince(since);
  if (!listed) return 'client.messages.list() was never called.';
  if (!(listed.dateSentAfter instanceof Date)) return '`dateSentAfter` should be a date.';
  if (listed.dateSentAfter > since) return '`dateSentAfter` is too late. Use oneSecondBefore(since).';
  return same(listed.to, SANDBOX, '`to`');
});

await check('Step 4: listInboundSince() returns the replies, oldest first', async () => {
  const replies = await listInboundSince(since, { from: YOU });
  return same(replies.map((r) => r.body), ['hold them', 'second'], 'The replies');
});

finish('02');
