import { listInboundSince } from '../phone.js';
import type { InboundMessage } from '../twilio/messaging.js';

// How long to wait after each try. Twenty seconds is nothing in real life,
// but nobody wants to sit through ten minutes of silence in a lesson. Change
// either one in .env.
export const TEXT_WAIT_MS = Number(process.env.TEXT_REPLY_TIMEOUT_MS) || 20_000;
export const CALL_WAIT_MS = Number(process.env.CALL_REPLY_TIMEOUT_MS) || 90_000;

/** What the agent does when nobody answers: the choice that wakes nobody up. */
export const SAFE_DEFAULT = 'no response after the call — holding everyone until morning by default';

export interface PollOptions {
  /** Only count replies from this number. */
  from: string;
  /** Only count replies sent after this moment. */
  since: Date;
  /** Give up after this long. */
  timeoutMs: number;
  /** How long to rest between checks. */
  intervalMs: number;
}

/**
 * Keeps checking for a reply until one arrives or time runs out. Returns the
 * reply, or null if there wasn't one. human.waitForReply() is built on this.
 */
export async function pollForReply(options: PollOptions): Promise<InboundMessage | null> {
  const { from, since, timeoutMs, intervalMs } = options;

  // #region Lesson 01, step 1: wait for a reply
  // TODO: Write a loop that asks "any reply yet?" until there is one, or
  // until timeoutMs has passed.
  throw new Error("pollForReply() isn't written yet. That's lesson 01, step 1.");
  // #endregion
}

/** A person the agent can reach. See human.ts for how each of these works. */
export interface Human {
  text(question: string): Promise<void>;
  call(question: string): Promise<void>;
  /** Waits up to `timeoutMs`. Returns what they said, or null if they said nothing. */
  waitForReply(timeoutMs: number): Promise<string | null>;
}

export interface Answer {
  decision: string;
  via: 'whatsapp' | 'whatsapp-after-call' | 'timeout';
}

/**
 * The escalation ladder: text, wait, call, wait again. Always comes back with
 * a decision, even if nobody answers.
 */
export async function askHuman(question: string, human: Human): Promise<Answer> {
  await human.text(question);

  // #region Lesson 01, step 2: climb the ladder
  // TODO: Text, wait, call, wait again. The question has been texted already.
  //   1. Wait for a reply to the text. If there is one, return it.
  //   2. No reply? Call them with the same question.
  //   3. Wait again. If there is a reply, return it.
  //   4. Still nothing? Return the safe default.
  throw new Error("The agent asked a human, but it doesn't know how to wait for an answer yet. That's lesson 01.");
  // #endregion
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
