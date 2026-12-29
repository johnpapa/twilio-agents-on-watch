import { sendMessage, placeEscalationCall, fetchMessageStatus, PRESENTER_NUMBER } from '../phone.js';
import type { InboundMessage } from '../twilio/messaging.js';
import { publish } from '../sse.js';
import { classifyDecision } from './decision.js';
import { pollForReply, type Human, type PollOptions } from './ask-human.js';
import { setAwaitingDecisionFrom, markHandled } from './conversation.js';

const TICK_MS = 1_000;
const TEXT_POLL_MS = Number(process.env.POLL_INTERVAL_MS) || 2_000;
// Extra tries after an unclear reply before giving up and accepting it as-is
// (wantsToHold() then defaults it to holding, same as any other unclear
// text). Keeps a confused human from silently getting the safe-default
// outcome without ever being told their answer didn't parse.
const CLARIFY_ROUNDS = 2;
/** Stands in for a photo or a voice note, which arrives with no text in it. */
const NO_WORDS = '(a message with no words)';
const CLARIFY_MESSAGE =
  'Sorry, not sure what you mean — reply "hold them", "send all", or "cancel" so I know what to do.';

/**
 * The one human this run can reach: text them, wait for them, call them.
 *
 * askHuman() decides *when* to do each of these. This file looks after the
 * details around them: showing every step in the browser, checking that a
 * text was delivered, and asking again when a reply makes no sense.
 */
export function connectToHuman(runId: string): Human {
  const to = PRESENTER_NUMBER();
  let textedAt = new Date();
  let called = false;

  return {
    async text(question) {
      const body = `${question} Reply "hold them", "send all", or "cancel".`;
      publish(runId, { type: 'message-sent', to, body, kind: 'question' });
      textedAt = new Date();
      // Claim this number until the run is over, so the stay-reachable poller
      // doesn't treat the decision as a fresh question and reply to it.
      setAwaitingDecisionFrom(to);
      const sid = await sendMessage(to, body);
      checkDelivery(runId, sid, 'The question text');
    },

    async waitForReply(timeoutMs) {
      // Always reads from when the text went out, even after the call: a reply
      // that lands while the phone is being dialled still counts.
      const via = called ? 'whatsapp-after-call' : 'whatsapp';
      const reply = await pollUntilClear(runId, to, textedAt, timeoutMs, TEXT_POLL_MS, via);
      return reply && wordsIn(reply);
    },

    async call(question) {
      publish(runId, { type: 'escalating', message: 'no answer — escalating to voice' });
      publish(runId, { type: 'calling', to });
      called = true;
      try {
        await placeEscalationCall(to, question);
      } catch (err) {
        // They can still answer the text, so keep waiting for that.
        showDropout(runId, "the call didn't go through", err);
      }
    },
  };
}

const wordsIn = (reply: InboundMessage) => reply.body?.trim() || NO_WORDS;

function startTicker(runId: string): ReturnType<typeof setInterval> {
  const start = Date.now();
  publish(runId, { type: 'waiting', elapsedSec: 0 });
  return setInterval(() => {
    publish(runId, { type: 'waiting', elapsedSec: Math.round((Date.now() - start) / 1000) });
  }, TICK_MS);
}

/** How long to give Twilio to transition a message past "queued"/"sent" before checking. */
const DELIVERY_CHECK_DELAY_MS = 5_000;

/**
 * Fire-and-forget: a few seconds after sending, check whether Twilio
 * actually delivered the message rather than just accepting the request.
 * `sendMessage` resolving only means Twilio queued it -- real delivery, or a
 * carrier/WhatsApp-side rejection, happens async and this app never checked
 * it. Found on a real run: the human's phone never buzzed, the run
 * escalated to a call anyway, and there was no way to tell "ignored" from
 * "never arrived." Never awaited by the caller -- this only adds a step to
 * the log, it must not delay the escalation flow it's observing.
 */
function checkDelivery(runId: string, sid: string, label: string): void {
  setTimeout(async () => {
    try {
      const status = await fetchMessageStatus(sid);
      if (status.status !== 'failed' && status.status !== 'undelivered') return;

      const detail = status.errorCode
        ? ` (Twilio error ${status.errorCode}${status.errorMessage ? `: ${status.errorMessage}` : ''})`
        : '';
      publish(runId, {
        type: 'step',
        tool: 'askHuman',
        message: `${label} failed to deliver${detail} — the human likely never saw it.`,
        severity: 'irreversible',
      });
    } catch {
      // Best-effort diagnostics only -- never let a status check crash the run.
    }
  }, DELIVERY_CHECK_DELAY_MS);
}

/**
 * Polls for a reply, and if it arrives but doesn't clearly mean hold or
 * send, texts back asking for a clearer answer and polls again -- up to
 * `CLARIFY_ROUNDS` extra times -- rather than silently accepting the first
 * thing that arrives and letting wantsToHold() guess. Each round gets its
 * own full `timeoutMs` window (so a chatty-but-unclear human can use up to
 * `(CLARIFY_ROUNDS + 1) * timeoutMs` before this gives up and accepts
 * whatever the last reply was as-is).
 *
 * Returns null only on genuine silence -- nobody replied at all, not even
 * once. Once there has been any engagement, even an unclear one, a later
 * round timing out returns that last reply instead of null: the human is
 * reachable by text, they just haven't nailed the exact answer yet, and
 * that's a reason to keep resolving it by text, not to give up on the
 * channel entirely and place a call. Getting this wrong is what caused a
 * real run to escalate to voice AND send a second, redundant clarification
 * after the human had already replied once.
 */
async function pollUntilClear(
  runId: string,
  to: string,
  since: Date,
  timeoutMs: number,
  intervalMs: number,
  via: string,
): Promise<InboundMessage | null> {
  let windowStart = since;
  let lastReply: InboundMessage | null = null;

  for (let round = 0; ; round++) {
    const ticker = startTicker(runId);
    // try/finally so the on-screen counter stops even when the poll throws.
    let reply: InboundMessage | null;
    try {
      reply = await pollThroughDropouts({ from: to, since: windowStart, timeoutMs, intervalMs });
    } finally {
      clearInterval(ticker);
    }

    if (!reply) return lastReply;

    lastReply = reply;
    // Claim the SID before publishing -- see markHandled's own comment for
    // why the awaitingDecisionFrom guard alone can't be trusted here.
    markHandled(reply.sid);
    publish(runId, { type: 'reply', text: wordsIn(reply), via });

    if (classifyDecision(wordsIn(reply)) !== 'unclear' || round >= CLARIFY_ROUNDS) {
      return reply;
    }

    publish(runId, { type: 'message-sent', to, body: CLARIFY_MESSAGE, kind: 'clarify' });
    try {
      await sendMessage(to, CLARIFY_MESSAGE);
    } catch (err) {
      showDropout(runId, "that text didn't go through", err);
    }
    // Start just after the reply we've already read. Twilio rounds to the
    // second and listInboundSince() looks back one, so starting from "now"
    // could read the same unclear reply again and ask twice.
    windowStart = new Date(reply.dateSent.getTime() + 1000);
  }
}

/**
 * pollForReply(), carrying on if the network or Twilio has a bad moment. A
 * two-second Wi-Fi drop shouldn't end a run that is waiting for a person.
 */
async function pollThroughDropouts(options: PollOptions): Promise<InboundMessage | null> {
  const deadline = Date.now() + options.timeoutMs;

  while (true) {
    try {
      return await pollForReply({ ...options, timeoutMs: Math.max(0, deadline - Date.now()) });
    } catch (err) {
      if (!isTemporary(err)) throw err;
      // The network is still down, so move on to the next way to reach them.
      if (Date.now() >= deadline) return null;
      console.error('[askHuman] a check for replies failed, trying again:', err instanceof Error ? err.message : err);
      await new Promise((resolve) => setTimeout(resolve, options.intervalMs));
    }
  }
}

/** Shows a bad moment on the screen. Anything else, such as a wrong number, still ends the run. */
function showDropout(runId: string, what: string, err: unknown): void {
  if (!isTemporary(err)) throw err;
  const message = `${what} (${err instanceof Error ? err.message : err}), so I'm still waiting for a reply`;
  publish(runId, { type: 'step', tool: 'askHuman', message });
}

/** True for a lost connection, a busy Twilio (429) or a Twilio outage (5xx). */
function isTemporary(err: unknown): boolean {
  const { status, code } = err as { status?: number; code?: string | number };
  if (typeof status === 'number') return status === 429 || status >= 500;
  return typeof code === 'string';
}
