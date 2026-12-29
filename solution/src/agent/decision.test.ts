#!/usr/bin/env -S npx tsx
/**
 * Tests classifyDecision() and wantsToHold() -- the logic that decides what
 * a real human's reply actually meant. Added after a real run found three
 * separate bugs in this area in one night: the exact-phrase-only matching,
 * the negation trap ("don't hold them, send now" misread on the literal
 * word "hold"), and unclear replies silently defaulting without ever being
 * distinguished from a real answer. Nothing here needs Twilio or a model --
 * that's the point, same reasoning as ask-human-hook.test.ts next to it.
 *
 * Run:  npx tsx src/agent/decision.test.ts (from solution/)
 */
import { classifyDecision, wantsToHold, wantsToCancel } from './decision.js';

const classifyCases: [string, 'send' | 'hold' | 'cancel' | 'unclear'][] = [
  // Clear hold, natural phrasing
  ['hold them', 'hold'],
  ['hold them please', 'hold'],
  ['hold em', 'hold'],
  ['hold em please', 'hold'],
  ['Hold', 'hold'],
  ['keep them until morning', 'hold'],
  ['nah, let it wait', 'hold'],
  ['no rush, hold off', 'hold'],
  ['lets wait till morning', 'hold'],

  // Clear send, natural phrasing
  ['send all', 'send'],
  ['send them all now', 'send'],
  ['send it now', 'send'],
  ['yeah go for it', 'send'],
  ['go ahead', 'send'],
  ['just send it', 'send'],
  ['ship it', 'send'],

  // The negation trap: "hold" appears literally but the meaning is send.
  ["don't hold them, send now", 'send'],
  ['no need to hold, go', 'send'],

  // Clear cancel, natural phrasing
  ['cancel', 'cancel'],
  ['cancel it', 'cancel'],
  ['cancel it, please', 'cancel'],
  ['abort', 'cancel'],
  ['never mind', 'cancel'],
  ['nevermind', 'cancel'],
  ["don't send it", 'cancel'],
  ["don't send anything", 'cancel'],
  ['scrap it', 'cancel'],
  ['kill it', 'cancel'],
  ['call it off', 'cancel'],
  ['stop', 'cancel'],
  ['stop, don\'t send it', 'cancel'],

  // "wait" stays hold, deliberately, even alone -- it must NOT be read as
  // cancel just because it could also mean "stop and think for a second".
  ['wait a sec', 'hold'],
  ['wait', 'hold'],

  // Canceling means the people who are awake hear nothing either, so a reply
  // that also says to hold gets asked about.
  ["don't send it, hold off instead", 'unclear'],
  ["don't send until morning", 'unclear'],
  ['stop, hold them', 'unclear'],
  ['hold on, send all', 'unclear'],

  // Phone keyboards type a curly apostrophe, which has to mean the same thing.
  ['don’t send it', 'cancel'],
  ['don’t wake them', 'hold'],
  ['don’t hold them, send now', 'send'],
  ['never send them', 'cancel'],

  // Anything short of a plain yes must not wake 4,000 people. Asking again
  // costs a text.
  ["can't talk now, who is this?", 'unclear'],
  ['not now', 'unclear'],
  ["don't do it", 'unclear'],
  ["don't text everyone", 'unclear'],
  ['let everyone sleep', 'hold'],
  ["please don't go ahead", 'unclear'],
  ['is everyone ok?', 'unclear'],
  ['send all?', 'unclear'],
  ["I'm in a meeting now", 'unclear'],
  ['all good', 'unclear'],
  ['I have to go', 'unclear'],
  ['no one should get it now', 'unclear'],
  ["don't wait for me", 'unclear'],
  ["don't cancel", 'unclear'],
  ['(a message with no words)', 'unclear'],

  ['send it tomorrow', 'unclear'],
  ['send it at 8', 'unclear'],
  ['send all except asleep', 'unclear'],
  ["if you send it now you're fired", 'unclear'],
  ['why would you send all of them', 'unclear'],
  ['let me do it', 'unclear'],

  ...[
    'send it 8am', 'send it Monday', 'send it next week', 'send it once they wake up', 'do it at eight',
    'send it to the ones who are up', 'send it just to Tokyo', 'send all minus Tokyo', 'send it to me first',
    'bad idea to send it', 'too early to send it', 'nothing to send', 'I didnt say send it', 'don t send it',
    'what did you send', 'who told you to send it', 'is it ok to send it', 'go ahead with the safe option',
    'No, go ahead with holding', 'thanks all', 'ok thanks everyone', 'all right', 'just now', 'tell me more',
  ].map((text): [string, 'unclear'] => [text, 'unclear']),

  // Still a plain yes.
  ...['send everything', 'send the notice', 'send this', 'send immediately', 'wake them up', 'yes to all', "don't hold them", 'go ahead and send it', 'send all, thanks!'].map(
    (text): [string, 'send'] => [text, 'send'],
  ),
  ['send em', 'send'],
  ['send to everyone', 'send'],
  ['Send all 👍', 'send'],
  ['yes, send', 'send'],
  ['yes send all please', 'send'],
  ['Send All!', 'send'],
  ['everyone', 'send'],
  ['all of them', 'send'],
  ['go', 'send'],
  ['now', 'send'],
  ['no, send all', 'send'],
  ['text everyone now', 'send'],
  ['no problem, go ahead', 'send'],

  // Genuinely unclear -- neither list matches, or both do.
  ['ok', 'unclear'],
  ['yes', 'unclear'],
  ['CBC', 'unclear'],
  ['Sloppy can poodle', 'unclear'],
  ['Win?', 'unclear'],
  ['', 'unclear'],

  // The no-reply fallback's own generated text has to round-trip as
  // something wantsToHold() reads as hold -- confirms that text was chosen
  // deliberately, not by accident.
  ['no response after the call — holding everyone until morning by default', 'hold'],
];

let failed = 0;
for (const [input, want] of classifyCases) {
  const got = classifyDecision(input);
  if (got !== want) {
    failed++;
    console.error(`FAIL classifyDecision  ${JSON.stringify(input)} -> ${got}, wanted ${want}`);
  }
}

const holdCases: [string, boolean][] = [
  ['hold them', true],
  ['send all', false],
  ['gibberish nonsense text', true],
  ["don't hold them, send now", false],
  ['', true],
  // Cancel is its own outcome, not a form of hold -- wantsToHold() must say
  // no here, or sendTheNotice would apply "hold until morning" to a human
  // who explicitly asked for nothing to be sent at all.
  ['cancel', false],
  ['cancel it', false],
];

for (const [input, want] of holdCases) {
  const got = wantsToHold(input);
  if (got !== want) {
    failed++;
    console.error(`FAIL wantsToHold  ${JSON.stringify(input)} -> ${got}, wanted ${want}`);
  }
}

const cancelCases: [string, boolean][] = [
  ['cancel', true],
  ['cancel it', true],
  ["don't send anything", true],
  ['hold them', false],
  ['send all', false],
  ['gibberish nonsense text', false],
  ['', false],
];

for (const [input, want] of cancelCases) {
  const got = wantsToCancel(input);
  if (got !== want) {
    failed++;
    console.error(`FAIL wantsToCancel  ${JSON.stringify(input)} -> ${got}, wanted ${want}`);
  }
}

if (failed > 0) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log(`ok — ${classifyCases.length + holdCases.length + cancelCases.length} assertions passed`);
