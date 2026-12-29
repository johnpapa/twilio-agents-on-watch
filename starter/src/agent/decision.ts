/**
 * Works out what a human's text reply actually means: send, hold, cancel, or
 * not clear enough to say. No Twilio and no model in here, just words.
 */
const NEGATES_HOLD = /\b(don'?t|do not|no need to|skip|forget)\s+(hold|wait)\b/i;
const SEND_WORDS =
  /\b(all|everyone|now|send it|send all|send them|go ahead|go for it|go|blast|do it|ship it|proceed|fire away|push it out)\b/i;
const HOLD_WORDS =
  /\b(hold|wait|morning|later|queue|schedule|delay|keep them|pause|hang on|hang tight|let them sleep|not yet|don'?t wake)\b/i;
// Checked before SEND_WORDS/HOLD_WORDS, not after -- "don't send it" would
// otherwise match SEND_WORDS' literal "send it" and read as the opposite of
// what was said, the same trap NEGATES_HOLD exists to avoid on the hold side.
// `stop` is here on its own; `wait` deliberately is not -- `wait` (and
// "wait a sec") already means hold in HOLD_WORDS, and letting it also mean
// cancel would make the same word claim two different outcomes with no way
// to tell which one a human meant.
const CANCEL_WORDS =
  /\b(cancel(?:led)?|abort|stop|scrap (?:it|this)|kill it|call it off|drop it|never\s?mind|don'?t bother|don'?t send(?:\s+(?:it|anything|any|them|this|at all))?|do not send)\b/i;

/**
 * A real reply is casual ("nah let it wait", "go for it", "keep them till
 * morning is fine"), not one of the exact phrases the SMS prompt suggests --
 * found on a real run where natural phrasings needed to work, not just an
 * exact match. `NEGATES_HOLD` exists because "hold" words are broad enough
 * that a literal "don't hold them, send now" would otherwise match on the
 * word "hold" alone and do the opposite of what was said.
 *
 * `'unclear'` is its own outcome, not folded into `'hold'` -- askHuman uses
 * it to ask the human to be clearer instead of silently guessing. Only
 * `wantsToHold()`, called once a decision is actually being applied,
 * treats unclear the same as hold: waking people is the mistake that can't
 * be undone, a few hours' delay is. `'cancel'` is its own outcome too, not
 * folded into `'hold'` -- a human who says don't send this at all should
 * get exactly that, not "hold until morning" applied on their behalf.
 */
export function classifyDecision(text: string): 'send' | 'hold' | 'cancel' | 'unclear' {
  if (CANCEL_WORDS.test(text)) return 'cancel';
  if (NEGATES_HOLD.test(text)) return 'send';
  const saysSend = SEND_WORDS.test(text);
  const saysHold = HOLD_WORDS.test(text);
  if (saysSend && !saysHold) return 'send';
  if (saysHold && !saysSend) return 'hold';
  return 'unclear';
}

export function wantsToHold(decision: string): boolean {
  const kind = classifyDecision(decision);
  return kind === 'hold' || kind === 'unclear';
}

export function wantsToCancel(decision: string): boolean {
  return classifyDecision(decision) === 'cancel';
}
