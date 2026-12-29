import './env.js';
import { getTwilioClient, PRESENTER_NUMBER } from './twilio/client.js';
import { placeEscalationCall } from './twilio/voice.js';
import { initDb, inspectAudience } from './db.js';
import { buildEscalationQuestion } from './agent/question.js';

/**
 * Places the exact same escalation call the live demo places, with no
 * WhatsApp step first -- useful for testing voice in isolation (e.g. while
 * the WhatsApp sender is still pending Meta's business verification). Asks
 * the real question, via the same buildEscalationQuestion() every run path
 * shares -- not a placeholder line.
 * A real, billed call. Only run this between 8am and 9pm in the
 * recipient's local time -- see twilio/voice.ts for why.
 */

const POLL_INTERVAL_MS = 2000;
const TIMEOUT_MS = 30_000;
const GOOD_STATUSES = new Set(['completed', 'in-progress', 'ringing']);
const BAD_STATUSES = new Set(['failed', 'busy', 'no-answer', 'canceled']);

async function main() {
  const to = PRESENTER_NUMBER();

  initDb();
  const slice = inspectAudience();
  const question = buildEscalationQuestion(slice);

  console.log(`[voice-check] question: "${question}"`);
  console.log(`[voice-check] placing a test escalation call to ${to}…`);
  const client = getTwilioClient();

  const sid = await placeEscalationCall(to, question);
  console.log(`[voice-check] placed, sid=${sid}, polling status…`);

  const start = Date.now();
  while (Date.now() - start < TIMEOUT_MS) {
    const fetched = await client.calls(sid).fetch();
    console.log(`[voice-check] status=${fetched.status}`);

    if (fetched.status === 'completed') {
      console.log('[voice-check] PASS -- call completed.');
      process.exit(0);
    }
    if (BAD_STATUSES.has(fetched.status)) {
      console.error(`[voice-check] FAIL -- status=${fetched.status}`);
      process.exit(1);
    }
    if (GOOD_STATUSES.has(fetched.status)) {
      console.log('[voice-check] call is live -- answer your phone.');
    }
    await sleep(POLL_INTERVAL_MS);
  }

  console.log('[voice-check] still in progress after 30s -- check your phone or the Twilio Console.');
  process.exit(0);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((err) => {
  console.error('[voice-check] error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
