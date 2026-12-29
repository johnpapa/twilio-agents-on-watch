import { listInboundSince, sendMessage } from './phone.js';
import { answerFollowUp } from './agent/index.js';
import { claimQuestion, showQuestion, showAnswer } from './agent/conversation.js';

const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS) || 4_000;

/**
 * Answers every new text since the last check, from anyone who has joined the
 * Sandbox. Returns the moment to check from next time.
 */
export async function answerNewQuestions(since: Date): Promise<Date> {
  let newest = since;

  // #region Lesson 04, step 1: answer each new question
  // TODO: Get the new messages. Answer each one that is ours to answer.
  // #endregion

  return newest;
}

/**
 * Runs in the background for as long as the server is up, so the agent can
 * still be texted long after a run has finished. No webhook, for the same
 * reason as everywhere else here: it needs no public URL.
 */
export function startReachablePoller(): void {
  let since = new Date();

  // #region Lesson 04, step 2: keep checking
  // TODO: Call answerNewQuestions() again every POLL_INTERVAL_MS.
  // #endregion
}
