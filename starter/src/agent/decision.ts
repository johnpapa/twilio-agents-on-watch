/**
 * Works out what a human's text reply actually means: send, hold, cancel, or
 * not clear enough to say. No Twilio and no model in here, just words.
 */
const NEGATES_HOLD = /\b(don'?t|do not|no need to|skip|forget)\s+(hold|wait)\b(?!\s+(for|up|on)\b)/i;
const NOT_HOLDING = /\b(don'?t|do not|no need to)\s+(hold|wait)\b/i;
// Phrases that can only mean "send it".
const SEND_PHRASES =
  /\b(send (?:it|all|them|em|now|to all|to everyone|everyone|everybody|anyway)|(?:text|notify|tell) (?:them|everyone|everybody|all)|go ahead|go for it|blast|do it|ship it|proceed|fire away|push it out)\b|\bsend[\s.!]*$/i;
// "all", "now" and "go" turn up in all sorts of texts ("I'm in a meeting
// now"), so they only count when there's nothing else in the reply.
const BARE_SEND =
  /^(?=.*\b(?:go|now|all|everyone|everybody)\b)(?:(?:yes|yeah|yep|ok|okay|sure|please|just|go|right|now|all|of|them|everyone|everybody)[\s,.!]*)+$/i;
// Any of these beside a "send" word means it isn't a plain yes.
const NOT_A_YES =
  /\?|\b(?:not|never|nobody|none|cannot|[a-z]+n't|dont|cant|wont|shouldnt)\b|\bno\s+(?!problem|worries|need|rush|send|just|go ahead)[a-z]/i;
// A condition, an exception or another time: "send it tomorrow", "all except
// Tokyo", "if you send it now you're fired".
const WITH_CONDITIONS =
  /\b(?:if|unless|until|till|except|only|but|why|when|after|before|would|could|tomorrow|tonight|awake|asleep|bed|let me|i'll|at \d+|in \d+|in an?)\b/i;
const NEGATES_CANCEL = /\b(?:don'?t|do not|never)\s+(?:cancel|stop|abort)\b/i;
const HOLD_WORDS =
  /\b(hold|wait|morning|later|queue|schedule|delay|keep them|pause|hang on|hang tight|let (?:them|em|everyone|everybody|people) sleep|not yet|don'?t wake)\b/i;
// Checked before SEND_WORDS/HOLD_WORDS, not after -- "don't send it" would
// otherwise match SEND_WORDS' literal "send it" and read as the opposite of
// what was said, the same trap NEGATES_HOLD exists to avoid on the hold side.
// `stop` is here on its own; `wait` deliberately is not -- `wait` (and
// "wait a sec") already means hold in HOLD_WORDS, and letting it also mean
// cancel would make the same word claim two different outcomes with no way
// to tell which one a human meant.
const CANCEL_WORDS =
  /\b(cancel(?:led)?|abort|stop|scrap (?:it|this)|kill it|call it off|drop it|never\s?mind|don'?t bother|don'?t send(?:\s+(?:it|anything|any|them|this|at all))?|(?:do not|never) send)\b/i;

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
export function classifyDecision(reply: string): 'send' | 'hold' | 'cancel' | 'unclear' {
  // Phone keyboards type a curly apostrophe. Without this, "don’t send it"
  // reads as "send it".
  const text = reply.trim().replace(/[‘’ʼ´`]/g, "'");

  if (NEGATES_CANCEL.test(text)) return 'unclear';
  if (CANCEL_WORDS.test(text)) return 'cancel';

  const notHolding = NEGATES_HOLD.test(text);
  const rest = text.replace(NEGATES_HOLD, '');
  const saysSend = notHolding || SEND_PHRASES.test(rest) || BARE_SEND.test(rest);
  const saysHold = HOLD_WORDS.test(rest);

  // Sending can't be undone, so it needs a plain yes. Anything else gets asked
  // about again.
  const plainYes = !NOT_A_YES.test(rest) && !WITH_CONDITIONS.test(rest);
  if (saysSend && !saysHold && plainYes) return 'send';
  // "Don't wait for me" has a hold word in it, but it isn't asking to hold.
  if (saysHold && !saysSend && !NOT_HOLDING.test(rest)) return 'hold';
  return 'unclear';
}

export function wantsToHold(decision: string): boolean {
  const kind = classifyDecision(decision);
  return kind === 'hold' || kind === 'unclear';
}

export function wantsToCancel(decision: string): boolean {
  return classifyDecision(decision) === 'cancel';
}
