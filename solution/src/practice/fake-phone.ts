import type { InboundMessage, MessageDeliveryStatus } from '../twilio/messaging.js';

/**
 * The pretend phone behind `npm run practice`. It stands in for Twilio and
 * for the person holding the phone: they ignore the text, answer once you
 * call, and text a question after the job is done.
 *
 * It has the same functions as the real thing, so your code can't tell the
 * difference.
 */
export const FAKE_NUMBER = '+15550100100';

export interface Behavior {
  /** Milliseconds until they answer the text. null means they ignore it. */
  answersTextAfter: number | null;
  /** Milliseconds until they reply to the call. null means they ignore that too. */
  answersCallAfter: number | null;
  /** Milliseconds from the agent's last text to their follow-up question. */
  asksQuestionAfter: number;
}

const USUAL: Behavior = { answersTextAfter: null, answersCallAfter: 3_200, asksQuestionAfter: 2_500 };
const DECISION = 'hold them';
const QUESTION = 'why did you hold them instead of just sending?';

let behavior = USUAL;
let inbox: InboundMessage[] = [];
let stage: 'new' | 'asked' | 'decided' | 'asked-question' = 'new';
let nextId = 1;

/** What the agent sent, for the lesson checks to look at. */
export const sent: { kind: 'text' | 'call'; to: string; body: string }[] = [];

/** How many times the agent has looked for texts, and whether the next look fails. For the checks too. */
export const inboxChecks = { count: 0, failNext: false };

export function resetFakePhone(change: Partial<Behavior> = {}): void {
  behavior = { ...USUAL, ...change };
  inbox = [];
  sent.length = 0;
  inboxChecks.count = 0;
  inboxChecks.failNext = false;
  stage = 'new';
}

/** Future-dated: a text sits in the inbox but can't be seen until its time comes. */
export function textFromHuman(body: string, delayMs = 0, from = FAKE_NUMBER): void {
  inbox.push({
    sid: `practice-in-${nextId++}`,
    from,
    body,
    dateSent: new Date(Date.now() + delayMs),
  });
}

export async function sendMessage(to: string, body: string): Promise<string> {
  sent.push({ kind: 'text', to, body });
  if (stage === 'new') {
    stage = 'asked';
    if (behavior.answersTextAfter !== null) {
      stage = 'decided';
      textFromHuman(DECISION, behavior.answersTextAfter);
    }
  } else if (stage === 'decided') {
    // The agent has just confirmed what it did. Now they have a question.
    stage = 'asked-question';
    textFromHuman(QUESTION, behavior.asksQuestionAfter);
  }
  return `practice-out-${nextId++}`;
}

export async function placeEscalationCall(to: string, question: string): Promise<string> {
  sent.push({ kind: 'call', to, body: question });
  if (behavior.answersCallAfter !== null) {
    stage = 'decided';
    textFromHuman(DECISION, behavior.answersCallAfter);
  }
  return `practice-call-${nextId++}`;
}

export async function listInboundSince(
  since: Date,
  opts: { from?: string } = {},
): Promise<InboundMessage[]> {
  inboxChecks.count++;
  // Looking takes a moment, as it does with Twilio. Otherwise a loop that
  // forgets to rest would freeze the whole server.
  await new Promise((resolve) => setTimeout(resolve, 1));
  if (inboxChecks.failNext) {
    inboxChecks.failNext = false;
    throw new Error('A pretend network failure');
  }
  const now = new Date();
  return inbox.filter(
    (m) => m.dateSent >= since && m.dateSent <= now && (!opts.from || m.from === opts.from),
  );
}

export async function fetchMessageStatus(): Promise<MessageDeliveryStatus> {
  return { status: 'delivered', errorCode: null, errorMessage: null };
}
