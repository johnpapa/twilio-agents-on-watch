/**
 * Works out what a human's text reply actually means: send, hold, cancel, or
 * not clear enough to say. No Twilio and no model in here, just words.
 */
const NOT_HOLDING = /\b(?:don'?t|do not|no need to|skip|forget)\s+(?:hold|wait)\b(?:\s+(?:them|it|em)\b)?/i;
// Sending can't be undone, so the whole reply has to be made of these words.
// Looking for "send it" anywhere isn't enough: "send it Monday", "too early to
// send it" and "send all minus Tokyo" all contain a yes, and none of them is one.
const SEND_VOCABULARY =
  /^(?:(?:no problem|no worries|fire away|push it out|wake (?:them|everyone|everybody)(?: up)?|go for it|go ahead|yes|yeah|yep|yup|ok|okay|sure|definitely|absolutely|please|pls|just|and|right now|anyway|immediately|asap|send|ship|blast|text|notify|tell|proceed|do it|go|now|all|everyone|everybody|everything|of|to|them|em|it|this|the|notice|message|thanks|thank you)(?: |$))+$/;
const SEND_ACTION = /\b(?:send|ship|blast|text|notify|tell|proceed|do it|go|fire away|push it out|wake)\b/;
// One of these alone is an answer too: we asked "send all?".
const SEND_TO_ALL = /^(?!.*\bthank)(?!just now).*\b(?:now|all|everyone|everybody|everything)\b/;
// Beside a hold word, this means the reply points both ways.
const MENTIONS_SENDING = /\b(?:send (?:it|all|them|em|now)|go ahead|go for it|ship it|blast)\b/i;
const NEGATES_CANCEL = /\b(?:don'?t|do not|never)\s+(?:cancel|stop|abort)\b/i;
const HOLD_WORDS =
  /\b(hold|wait|morning|later|queue|schedule|delay|keep them|pause|hang on|hang tight|let (?:them|em|everyone|everybody|people) sleep|not yet|don'?t wake)\b/i;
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
 * exact match. `NOT_HOLDING` exists because "hold" words are broad enough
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

  const rest = text.replace(NOT_HOLDING, '');
  const saysHold = HOLD_WORDS.test(rest);
  // "Don't send until morning" could mean either one, so ask.
  if (CANCEL_WORDS.test(text)) return saysHold ? 'unclear' : 'cancel';
  if (saysHold) return MENTIONS_SENDING.test(rest) ? 'unclear' : 'hold';
  return isPlainYes(rest) || (rest !== text && !/[a-z]/i.test(rest)) ? 'send' : 'unclear';
}

function isPlainYes(text: string): boolean {
  if (text.includes('?')) return false;
  const words = text
    .toLowerCase()
    .replace(/^\s*(?:no|nah)\s*[,.!]/, '') // "no, send all"
    .replace(/[^a-z0-9']+/g, ' ')
    .trim();
  return SEND_VOCABULARY.test(words) && (SEND_ACTION.test(words) || SEND_TO_ALL.test(words));
}

export function wantsToHold(decision: string): boolean {
  const kind = classifyDecision(decision);
  return kind === 'hold' || kind === 'unclear';
}

export function wantsToCancel(decision: string): boolean {
  return classifyDecision(decision) === 'cancel';
}
