import { getTwilioClient, TWILIO_NUMBER } from './client.js';

const VOICE = 'Google.en-US-Chirp3-HD-Kore';

/**
 * Places a voice call that speaks `question` aloud using inline TwiML
 * (`twiml` param on calls.create -- ~4,096 char max, nothing to host, no
 * tunnel needed). Asks the person to reply by text since the rest of this
 * demo is polling-only, no webhooks -- so a spoken <Gather> response isn't
 * an option here.
 *
 * This is a real, irreversible action with a real charge -- Twilio's own
 * guidance for this call is to confirm intent before placing it and to
 * place it ONLY between 8am and 9pm in the recipient's local time -- that is
 * the permitted window, and calling outside it is off limits, not merely
 * discouraged. Fine for a single pre-confirmed presenter number in a demo; a
 * production version needs actual TCPA consent handling and a timezone check
 * on `to`, not just a comment saying so.
 */
export async function placeEscalationCall(to: string, question: string): Promise<string> {
  // Clean the question up for speech, then make it safe to put inside XML.
  const spoken = escapeForTwiml(sanitizeForSpeech(question));

  // #region Lesson 03, step 1: write what the voice says
  // TODO: Write what the voice says. It has to include ${spoken}.
  const twiml = '';
  // #endregion

  // #region Lesson 03, step 2: place the call
  // TODO: Call `to` with client.calls.create(), then return the call's sid.
  throw new Error("The text went unanswered, but the agent can't call anyone yet. That's lesson 03.");
  // #endregion
}

/**
 * Two independent TTS gotchas, both found on a real call, neither guessed:
 *
 * 1. Thousands-separator commas ("4,136" -> "4136"). The comma reads to the
 *    TTS voice as a clause break, not a separator -- "four" (pause) "one
 *    hundred thirty-six", dropping "thousand" entirely.
 * 2. Underscores from raw IANA zone names ("Sao_Paulo" -> "Sao Paulo"). The
 *    model-driven run tier sees `asleepZones` (e.g. "America/Sao_Paulo") in
 *    the tool result and sometimes works a zone name into its question --
 *    the voice reads the underscore literally as the word "underscore".
 *
 * Both have to live here, not upstream: the model-driven tier composes its
 * own question text, so there's no single call site that formats every
 * number or zone name that might end up spoken -- only every string that
 * ends up here, right before <Say>.
 */
function sanitizeForSpeech(text: string): string {
  let prev: string;
  do {
    prev = text;
    text = text.replace(/(\d),(\d)/g, '$1$2');
  } while (text !== prev);
  return text.replace(/_/g, ' ');
}

function escapeForTwiml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
