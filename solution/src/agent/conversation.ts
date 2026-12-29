import type { InboundMessage } from '../twilio/messaging.js';
import { getLastRunSummary } from './context.js';
import { publish } from '../sse.js';

/**
 * Keeps track of who each incoming text belongs to. Two loops read the same
 * inbox -- askHuman() waiting for a decision, and the stay-reachable poller
 * answering questions afterward -- and every text must be answered once.
 */
const handledSids = new Set<string>();

let activeRunId: string | null = null;
let awaitingDecisionFrom: string | null = null;

/** The stream that inbound closing-beat exchanges get mirrored onto, if any. */
export function setActiveRunId(runId: string | null) {
  activeRunId = runId;
}

/**
 * Tell the poller that a run is currently waiting on this number to answer a
 * question. Both this poller and askHuman's own poll read the same inbound
 * messages, so without this the human's decision ("hold them") gets picked up
 * twice: once to continue the run, and once here as if it were an unrelated
 * question. The run hasn't finished at that point, so the answer came back
 * from an empty summary -- the agent would text "you haven't run the demo
 * yet" seconds after you told it what to do, live, on stage.
 */
export function setAwaitingDecisionFrom(number: string | null) {
  awaitingDecisionFrom = number;
}

/**
 * Mark a message SID as already handled by askHuman's own poll, so this
 * poller's independent 4-second cadence never re-processes it as a fresh
 * post-run question.
 *
 * The `awaitingDecisionFrom` guard alone isn't enough: it only blocks a tick
 * that lands *while* a decision is pending, but askHuman resolving, the
 * model calling sendTheNotice, and sendTheNotice clearing the guard all
 * typically finish in about a second -- comfortably faster than this
 * poller's own 4-second tick. So the tick that finally *sees* the SID for
 * the first time often lands after the guard has already cleared, finds
 * `awaitingDecisionFrom` empty, and answers the same reply a second time as
 * if it were a brand new question. Found on a real run: a human's "cancel"
 * got a correct confirmation from sendTheNotice, then a second, differently
 * worded answer from here moments later, both replying to the same text.
 */
export function markHandled(sid: string): void {
  handledSids.add(sid);
}

/**
 * True when this message is a new question for us to answer. It also claims
 * the message, so the next check a few seconds later won't answer it again.
 */
export function claimQuestion(msg: InboundMessage): boolean {
  if (handledSids.has(msg.sid)) return false;
  handledSids.add(msg.sid);

  // The run is mid-flight and this is the answer it asked for. Leave it to
  // askHuman(); replying here would talk over the run.
  if (awaitingDecisionFrom && msg.from === awaitingDecisionFrom) return false;

  // Nothing has run yet, so there is nothing to answer questions *about*.
  return getLastRunSummary() !== null;
}

/** Show an incoming question in the browser. */
export function showQuestion(msg: InboundMessage): void {
  if (activeRunId) publish(activeRunId, { type: 'closing-question', from: msg.from, text: msg.body });
}

/** Show our answer in the browser. */
export function showAnswer(msg: InboundMessage, answer: string): void {
  if (activeRunId) publish(activeRunId, { type: 'closing-answer', to: msg.from, text: answer });
}
