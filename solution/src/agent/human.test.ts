#!/usr/bin/env -S npx tsx
/**
 * An unclear reply gets asked about once, not twice. Twilio rounds times to
 * the second, so the same reply could be read again in the next round.
 */
process.env.PRESENTER_PHONE_NUMBER = '+15550100100';
process.env.POLL_INTERVAL_MS = '20';

const { useTwilioClientForChecks } = await import('../twilio/client.js');
const { connectToHuman } = await import('./human.js');

const texts: string[] = [];
const inbox: Record<string, unknown>[] = [];
const wholeSecond = () => new Date(Math.floor(Date.now() / 1000) * 1000);
const reply = (body: string, dateSent: Date) =>
  inbox.push({ sid: `SM${inbox.length}`, direction: 'inbound', from: 'whatsapp:+15550100100', body, dateSent });

useTwilioClientForChecks({
  messages: Object.assign(() => ({ fetch: async () => ({ status: 'delivered' }) }), {
    create: async ({ body }: { body: string }) => {
      texts.push(body);
      if (texts.length === 1) reply('ok', wholeSecond());
      else setTimeout(() => reply('send all', wholeSecond()), 1_100);
      return { sid: 'SM-out' };
    },
    list: async () => inbox,
  }),
});

const human = connectToHuman('test');
await human.text('Send now, or hold?');
const answer = await human.waitForReply(3_000);

if (answer !== 'send all' || texts.length !== 2) {
  console.error(`FAIL answer=${answer}, texts sent=${texts.length} (wanted "send all" and 2)`);
  process.exit(1);
}
console.log('ok — an unclear reply is asked about once');
process.exit(0);
