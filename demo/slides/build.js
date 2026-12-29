const pptxgen = require('pptxgenjs');
const QRCode = require('qrcode');
const fs = require('node:fs');

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pres.author = 'John Papa';
pres.title = "Nobody's Watching the Agent";

// ---- Palette: Twilio brand on near-black. Dark throughout so the deck and the
// demo app (dark themed) feel like one surface when he alt-tabs. ----
const INK = '0D1420';
const CARD = '18222F';
const CARD_HI = '221A22';
const CODE_BG = '111A26';
const RED = 'F22F46';
const WHITE = 'FFFFFF';
const MUTED = '95A1B2';
const DIM = '626F82';
const GREEN = '36D399';
// Warnings are amber, never red. Red is the brand accent and has to stay
// readable as "Twilio" rather than "error" -- especially on the closing slide.
const AMBER = 'F5A524';

// Syntax colors for the code slides.
const CM = '5F7085'; // comment
const KW = 'C792EA'; // keyword
const FN = '82AAFF'; // function / method
const ST = 'C3E88D'; // string
const NU = 'F78C6C'; // number
const XM = 'FFCB6B'; // xml tag
const PL = 'D6DEEB'; // plain

const H = 'Arial';       // headers
const B = 'Calibri';     // body
const MONO = 'Courier New';

// ---- The app paths printed on the code slides. If the app moves, change this
// and rebuild. Keep the code on slides 8, 9 and 19-21 true to those files.
const APP_SRC = 'solution/src';

// ---- OPTIONAL: EDIT THESE TWO BEFORE THE TALK -------------------------------
// Fill in both and the closing slide invites the room to text the agent, with a
// QR code that opens WhatsApp with the join message already typed. The Sandbox
// only delivers to numbers that have joined it, so a number without its join
// code leaves everyone with silence. Leave either one blank and the slide makes
// no invitation at all.
//
// Both come from your Twilio Console -> Messaging -> Try it out -> WhatsApp
// Sandbox. Don't commit your own values: this repository is public.
const SANDBOX_NUMBER = '';    // e.g. '+1 555 123 4567'
const SANDBOX_JOIN_CODE = ''; // e.g. 'join amber-tiger'
const HAS_INVITE = Boolean(SANDBOX_NUMBER && SANDBOX_JOIN_CODE);

/**
 * The wa.me deep link the QR encodes. Scanning it opens a chat with the
 * sandbox number and pre-fills the join message -- the recipient only has to
 * hit send. Digits only, no "+" or spaces, per wa.me's format.
 */
function sandboxJoinLink() {
  const digits = SANDBOX_NUMBER.replace(/[^0-9]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(SANDBOX_JOIN_CODE)}`;
}

const QR_FILE = 'join-qr.png';

/** Written next to the deck at build time, and only when there's an invitation to encode. */
async function writeJoinQr() {
  if (!HAS_INVITE) {
    if (fs.existsSync(QR_FILE)) fs.unlinkSync(QR_FILE);
    return false;
  }
  await QRCode.toFile(QR_FILE, sandboxJoinLink(), {
    margin: 1,
    width: 600,
    color: { dark: '0D1420', light: 'FFFFFFFF' }, // dark ink on white -- phones need the contrast
  });
  return true;
}

const W = 13.333;
const M = 0.9;              // side margin
const CW = W - M * 2;       // content width 11.533

function slide() {
  const s = pres.addSlide();
  s.background = { color: INK };
  return s;
}

// Small red kicker label used across slides as the connective motif.
function kicker(s, text, opts = {}) {
  s.addText(text, {
    x: M, y: opts.y ?? 1.2, w: 8, h: 0.35,
    fontFace: H, fontSize: 14, bold: true, color: RED,
    charSpacing: 2.0, margin: 0, isTextBox: true,
    ...(opts.objectName ? { objectName: opts.objectName } : {}),
  });
}

function title(s, text, y = 0.9, objectName) {
  s.addText(text, {
    x: M, y, w: CW, h: 0.85,
    fontFace: H, fontSize: 36, bold: true, color: WHITE,
    margin: 0, isTextBox: true,
    ...(objectName ? { objectName } : {}),
  });
}

// Red numeral in a circle — the repeated motif on the card slides.
function numDot(s, n, x, y, d = 0.52) {
  s.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: RED } });
  s.addText(String(n), {
    x, y, w: d, h: d,
    fontFace: H, fontSize: 15, bold: true, color: WHITE,
    align: 'center', valign: 'middle', margin: 0, isTextBox: true,
  });
}

function caption(s, text, y, objectName) {
  s.addText(text, {
    x: M, y, w: CW, h: 0.4,
    fontFace: B, fontSize: 14, color: DIM, italic: true,
    valign: 'top', margin: 0, isTextBox: true,
    ...(objectName ? { objectName } : {}),
  });
}

/**
 * A syntax-highlighted code block. `lines` is an array of lines; each line is
 * an array of [text, color] tokens. An empty array renders a blank line.
 * Indentation is carried in the token text -- pptxgenjs preserves it.
 */
function codeBlock(s, { x = M, y, w, h, lines, size = 15.5, objectName }) {
  s.addShape(pres.ShapeType.roundRect, {
    x, y, w, h,
    fill: { color: CODE_BG }, line: { color: '2A3646', width: 1 }, rectRadius: 0.06,
    ...(objectName ? { objectName } : {}),
  });
  const runs = [];
  lines.forEach((line, i) => {
    const last = i === lines.length - 1;
    if (line.length === 0) {
      runs.push({ text: ' ', options: { breakLine: !last } });
      return;
    }
    line.forEach(([text, color], j) => {
      runs.push({
        text,
        options: { color, breakLine: j === line.length - 1 && !last },
      });
    });
  });
  s.addText(runs, {
    x: x + 0.34, y: y + 0.26, w: w - 0.68, h: h - 0.52,
    fontFace: MONO, fontSize: size, lineSpacing: Math.round(size * 1.62),
    valign: 'top', margin: 0, isTextBox: true,
  });
}

/* ------------------------------------------------------ 1. Hook (no name) */
{
  const s = slide();
  s.addShape(pres.ShapeType.ellipse, {
    x: 9.0, y: 0.5, w: 6.2, h: 6.2,
    fill: { color: RED, transparency: 90 },
  });
  s.addText("Nobody's Watching", {
    x: M, y: 2.35, w: 11.0, h: 0.95,
    fontFace: H, fontSize: 54, bold: true, color: WHITE, margin: 0, isTextBox: true,
  });
  s.addText('the Agent.', {
    x: M, y: 3.25, w: 11.0, h: 0.95,
    fontFace: H, fontSize: 54, bold: true, color: RED, margin: 0, isTextBox: true,
  });
  s.addText(
    'The last hop of any agentic system is a person —\nand people aren’t sitting in your app.',
    {
      x: M, y: 4.6, w: 8.4, h: 1.0,
      fontFace: B, fontSize: 19, color: MUTED, lineSpacing: 27, margin: 0, isTextBox: true,
    },
  );
  s.addNotes(
    '[0:00-0:20]\n\n' +
    '"Okay, be honest — how many of you have handed an agent a task and ' +
    'just... walked away? ...\n\n' +
    'I certainly have. Well, what happens the moment the ' +
    'agent hits something it should not decide on its own — when nobody\'s ' +
    'watching the agent?"',
  );
}

/* ------------------------------------- 2. Problem, step 1  (MORPH source) */
{
  const s = slide();
  kicker(s, 'THE PROBLEM', { y: 1.3, objectName: 'kicker' });
  s.addText('Agents are getting autonomy.', {
    x: M, y: 2.8, w: CW, h: 1.2,
    fontFace: H, fontSize: 46, bold: true, color: WHITE,
    margin: 0, isTextBox: true, objectName: 'heroLine',
  });
  s.addNotes(
    '[0:20-0:25]  Pause here for a second.\n\n' +
    '"We keep handing agents more real authority."',
  );
}

/* ------------------------------------- 3. Problem, step 2  (MORPH target) */
{
  const s = slide();
  kicker(s, 'THE PROBLEM', { y: 1.3, objectName: 'kicker' });
  s.addText('Agents are getting autonomy.', {
    x: M, y: 2.05, w: CW, h: 0.8,
    fontFace: H, fontSize: 29, bold: true, color: DIM,
    margin: 0, isTextBox: true, objectName: 'heroLine',
  });
  s.addText(
    [
      { text: 'Humans aren’t getting more ', options: { color: WHITE } },
      { text: 'reachable.', options: { color: RED } },
    ],
    {
      x: M, y: 2.95, w: CW, h: 1.9,
      fontFace: H, fontSize: 46, bold: true,
      margin: 0, isTextBox: true, objectName: 'heroLine2',
    },
  );
  s.addText('Every escalation path we ship assumes someone is watching a dashboard.', {
    x: M, y: 4.95, w: CW, h: 0.5,
    fontFace: B, fontSize: 17.5, color: MUTED, valign: 'top',
    margin: 0, isTextBox: true,
  });
  s.addNotes(
    '[0:25-0:36]  Say it slowly.\n\n' +
    '"Agent autonomy has gone up, while human reachability has not. Every ' +
    'escalation path we ship assumes somebody is sitting in the app ' +
    'watching a dashboard — and often nobody is."',
  );
}

/* --------------------------- 4-6. The escalation ladder (MORPH sequence) */
const LADDER_Y = 3.45;
const CARD_W = 3.54;
const CARD_H = 1.9;
const COL = [M, 4.89, 8.88];
const CENTER_X = 4.89; // dead center on a 13.333" canvas

/**
 * The escalation journey: a strip along the top of every story slide.
 *
 * Not to be confused with the developer journey, which is the five-level
 * curriculum on the closing slide. This one is what the *agent* walks to
 * reach a person; that one is what a *person* walks to build it.
 *
 * Once the ladder is introduced it never leaves: each slide lights the rung
 * it is talking about, so nobody has to hold the sequence in their head or
 * work out where a code sample fits. Steps stay in the same place with the
 * same objectNames, so Morph carries the strip between slides and the room
 * watches it advance rather than redraw.
 */
const CRUMBS = ['Hits a decision', 'Texts you', 'Waits', 'Calls you', 'You text back'];

function crumbs(s, active, current = active[active.length - 1]) {
  const lit = new Set(active);
  const slot = 1.92;
  const dotY = 0.4;
  const dotD = 0.14;
  const mid = dotY + dotD / 2;
  // Labels are centred under their dot, so the strip starts half a slot in --
  // otherwise the first one ("Hits a decision") hangs off the left edge.
  const x0 = M + slot / 2 - dotD / 2;

  // One hairline behind the whole strip: the path the escalation walks.
  s.addShape(pres.ShapeType.rect, {
    x: x0 + dotD / 2, y: mid - 0.008, w: slot * (CRUMBS.length - 1), h: 0.016,
    fill: { color: '253141' }, line: { type: 'none' }, objectName: 'crumbRail',
  });

  // A soft halo marks *where we are right now*, separate from which steps
  // are already lit -- one shared objectName across all three ladder
  // slides, so Morph slides it to the right each time instead of leaving
  // the strip looking static while only individual dots recolor.
  const curX = x0 + current * slot + dotD / 2;
  s.addShape(pres.ShapeType.ellipse, {
    x: curX - 0.17, y: mid - 0.17, w: 0.34, h: 0.34,
    // Matches whatever color the dot underneath it will end up -- a red
    // halo settling on the green final dot read as two different-colored
    // circles clashing rather than one marker arriving.
    fill: { color: current === CRUMBS.length - 1 ? GREEN : RED, transparency: 75 },
    line: { type: 'none' },
    objectName: 'crumbActive',
  });

  CRUMBS.forEach((label, i) => {
    const x = x0 + i * slot;
    const on = lit.has(i);
    // Last rung is the point of the whole thing, so it lands green rather
    // than brand red -- an outcome, not another alarm.
    const color = i === CRUMBS.length - 1 ? GREEN : RED;
    s.addShape(pres.ShapeType.ellipse, {
      x, y: dotY, w: dotD, h: dotD,
      fill: { color: on ? color : INK },
      line: { color: on ? color : '3C4A5C', width: 1.25 },
      objectName: `crumbDot${i}`,
    });
    s.addText(label, {
      x: x + dotD / 2 - slot / 2, y: dotY + 0.26, w: slot, h: 0.32,
      fontFace: B, fontSize: 14, bold: on,
      // Inactive steps are context, not decoration -- MUTED, not DIM, so they
      // stay readable from the back row instead of merging into the ink.
      color: on ? WHITE : MUTED, align: 'center',
      margin: 0, isTextBox: true, objectName: `crumbLabel${i}`,
    });
  });
}

function ladderChrome(s) {
  s.addText('So the agent comes and finds you.', {
    x: M, y: 1.1, w: CW, h: 0.8,
    fontFace: H, fontSize: 36, bold: true, color: WHITE,
    margin: 0, isTextBox: true, objectName: 'ladderTitle',
  });
  s.addText('Two channels.', {
    x: M, y: 1.95, w: CW, h: 0.5,
    fontFace: B, fontSize: 16.5, color: MUTED,
    margin: 0, isTextBox: true, objectName: 'ladderSub',
  });
  // No byline here on purpose. He introduces himself out loud on this slide
  // (see its notes), and printing the same fact underneath at the same moment
  // is redundant. The name belongs once, on the closing slide, where someone
  // might actually want to write something down.
}

// One rung of the ladder. `id` drives objectName so morph tracks it across slides.
function rung(s, id, x, y, label, labelColor, head, body, network, netColor, highlight) {
  s.addShape(pres.ShapeType.roundRect, {
    x, y, w: CARD_W, h: CARD_H,
    fill: { color: highlight ? CARD_HI : CARD },
    line: { color: highlight ? RED : '2A3646', width: highlight ? 1.5 : 1 },
    rectRadius: 0.1,
    objectName: id + 'Box',
  });
  s.addText(label, {
    x: x + 0.3, y: y + 0.24, w: CARD_W - 0.6, h: 0.3,
    fontFace: H, fontSize: 13, bold: true, color: labelColor,
    charSpacing: 1.4, margin: 0, isTextBox: true, objectName: id + 'Label',
  });
  s.addText(head, {
    x: x + 0.3, y: y + 0.6, w: CARD_W - 0.6, h: 0.45,
    fontFace: H, fontSize: 21, bold: true, color: WHITE,
    margin: 0, isTextBox: true, objectName: id + 'Head',
  });
  s.addText(body, {
    x: x + 0.3, y: y + 1.08, w: CARD_W - 0.6, h: 0.7,
    fontFace: B, fontSize: 14, color: MUTED, lineSpacing: 18,
    margin: 0, isTextBox: true, objectName: id + 'Body',
  });

  // A coloured dot per network, sitting just under the card. Two dots, two
  // colours, two networks -- readable from the back of the room without
  // anyone having to finish reading a line of text.
  if (network) {
    s.addShape(pres.ShapeType.ellipse, {
      x: x + 0.3, y: y + CARD_H + 0.13, w: 0.1, h: 0.1,
      fill: { color: netColor }, line: { type: 'none' },
      objectName: id + 'NetDot',
    });
    s.addText(network, {
      x: x + 0.5, y: y + CARD_H + 0.02, w: CARD_W - 0.7, h: 0.3,
      fontFace: B, fontSize: 14, color: MUTED, valign: 'middle',
      margin: 0, isTextBox: true, objectName: id + 'Net',
    });
  }
}

function chevron(s, x, id) {
  s.addShape(pres.ShapeType.rightArrow, {
    x, y: LADDER_Y + CARD_H / 2 - 0.11, w: 0.36, h: 0.22,
    fill: { color: '3B4859' },
    objectName: id,
  });
}

// Two extra fields per rung: the network it rides on, and the colour that
// marks it. This is the slide where "two channels" is said out loud, so it's
// where the two *networks* have to be visible -- one glance, no sentence.
// Body copy for cards that appear on more than one slide (agent: 4,5,6;
// text: 5,6) forces its own line break with \n rather than trusting natural
// wrap. These boxes are Morph pairs -- PowerPoint interpolates each run's
// position between the two slides, and natural wrap sits close enough to a
// word boundary here that different renders (even the same renderer, twice)
// can flip which line a word lands on. When that happens on only one side
// of a pair, Morph doesn't just fail to animate -- it visibly yanks the
// flipped word to a different spot. An authored break removes the ambiguity
// instead of hoping the wrap point holds.
// Both network dots below share one colour on purpose. GREEN and AMBER
// already mean something specific elsewhere in this deck -- GREEN is a good
// outcome ("You text back", the closing CTA), AMBER is a judgement call ("It's
// still running", the escalation row on slide 11). Colouring the two
// networks green and amber would quietly tell the room WhatsApp is the safe
// choice and the phone call is a warning, which isn't true and isn't the
// point -- they're just two different networks. The label text already
// carries that distinction; the dot doesn't need to argue for one of them.
const RUNGS = {
  agent: ['THE AGENT', MUTED, 'Doing real work',
    'Hits a call that isn’t its to make.\nStops instead of guessing.', null, null],
  text: ['CHANNEL 1  ·  WHATSAPP', RED, 'It texts you',
    'Low friction, easy to miss.\nIt lands in the same pile as everything else.',
    'over the internet', MUTED],
  call: ['CHANNEL 2  ·  PHONE CALL', RED, 'Then it calls you',
    'A different signal, not a louder one — and the voice says what’s actually wrong.',
    'over the phone network', MUTED],
};

// Step 1 — the agent alone, dead center. This is where he says his name.
{
  const s = slide();
  ladderChrome(s);
  crumbs(s, [0]);
  rung(s, 'agent', CENTER_X, LADDER_Y, ...RUNGS.agent, true);
  s.addNotes(
    '[0:36-0:52]\n\n' +
    '"Hi, I am John Papa, and this is how we fix it: instead of the human ' +
    'watching the agent, the agent comes and finds you. It is still doing ' +
    'real work — it just hit a call that is not its to make."',
  );
}

// Step 2 — agent slides left, the text channel appears.
{
  const s = slide();
  ladderChrome(s);
  crumbs(s, [0, 1]);
  rung(s, 'agent', COL[0], LADDER_Y, ...RUNGS.agent, false);
  chevron(s, 4.47, 'chev1');
  rung(s, 'text', COL[1], LADDER_Y, ...RUNGS.text, true);
  s.addNotes(
    '[0:52-1:04]\n\n' +
    '"First the agent texts you. And then nothing comes back — and the agent ' +
    'has no way to tell the difference between you thinking about it and you ' +
    'never seeing it. That\'s a problem."',
  );
}

// Step 3 — the call rung lands.
{
  const s = slide();
  ladderChrome(s);
  crumbs(s, [0, 1, 2, 3]);
  rung(s, 'agent', COL[0], LADDER_Y, ...RUNGS.agent, false);
  chevron(s, 4.47, 'chev1');
  rung(s, 'text', COL[1], LADDER_Y, ...RUNGS.text, false);
  chevron(s, 8.46, 'chev2');
  rung(s, 'call', COL[2], LADDER_Y, ...RUNGS.call, true);
  // Plant the "where would I use this?" flag BEFORE the demo, so nobody
  // spends the demo half-wondering. Slide 10 pays it off properly.
  s.addText(
    [
      { text: 'Any agent that has tools can do this', options: { color: WHITE, bold: true } },
      { text: ' — including the coding agent you already run.', options: { color: MUTED } },
    ],
    {
      x: M, y: 5.9, w: CW, h: 0.45,
      fontFace: B, fontSize: 16.5, valign: 'top', margin: 0, isTextBox: true,
    },
  );
  s.addNotes(
    '[1:04-1:28]\n\n' +
    '"So it tries a different channel. Not necessarily a louder one — but a ' +
    'different one, with a voice that says the actual problem out loud. Some ' +
    'people answer texts, some answer calls. The agent does not get to know ' +
    'which one you are, so it tries both. And this works in any agent that ' +
    'has tools — including the coding agent you are already running."\n\n' +
    'Advance to DEMO and alt-tab to the browser.',
  );
}

/* ---------------------------------------------------- 7. Demo cue card */
{
  const s = slide();
  // A dimmed backdrop of the actual app, so alt-tabbing to and from the
  // browser isn't a jump cut between two unrelated-looking surfaces.
  const shotH = 7.5;
  const shotW = shotH * (2880 / 1720);
  s.addImage({
    path: 'demo-screenshot.png',
    x: (W - shotW) / 2, y: 0, w: shotW, h: shotH,
  });
  s.addShape(pres.ShapeType.rect, {
    x: 0, y: 0, w: W, h: 7.5, fill: { color: INK, transparency: 20 },
  });
  s.addShape(pres.ShapeType.ellipse, {
    x: W / 2 - 0.13, y: 2.25, w: 0.26, h: 0.26, fill: { color: RED },
  });
  s.addText('DEMO', {
    x: 0, y: 2.75, w: W, h: 1.5,
    fontFace: H, fontSize: 88, bold: true, color: WHITE,
    align: 'center', charSpacing: 6, margin: 0, isTextBox: true,
  });
  s.addNotes(
    '"This is a little app I built so you can see something that normally\n' +
    'happens where nobody can watch it. On the left is my phone. On the right\n' +
    'is the agent, thinking out loud."\n\n' +
    '[1:28-3:03]  LIVE DEMO — about 1:35. Alt-tab now.\n\n' +
    'Prompt: "Send the outage notice to everyone affected by the incident."\n\n' +
    '1. Pulls 12,400 customers, checks local time. ~4,000 asleep.\n' +
    '   "Nothing here is broken. It can send. It just worked out that ' +
    'four thousand of these people are asleep right now — and texting to ' +
    'people who\'re asleep is not its call to make."\n' +
    '2. Phone buzzes. Leave it alone.\n' +
    '   "I am going to do what a lot of us do with a buzz mid-meeting."\n' +
    '3. Ticker counts up. "...and nothing. That is the point."\n' +
    '4. Phone RINGS, for real. Hold it up so the room can see the caller ID, ' +
    'then answer on speaker, near your mic. The call opens by saying who it ' +
    'is before it asks the question. Let all of it finish: nobody should get ' +
    'an unexplained call from an agent.\n' +
    '5. Reply "hold them" by text. "Watch it adapt."\n' +
    '6. Notifies who\'s awake, queues the rest for 8am. Stop here.\n' +
    '   "Real decision, made by a human, on a phone call, in under a minute."',
  );
}

/* ------------------------------------------ 8. The escalation, in code */
{
  const s = slide();
  crumbs(s, [0, 1, 2, 3]);
  title(s, 'That’s the whole escalation.');
  s.addText('Text, wait, call — human.text and human.call are just Twilio’s APIs. The agent decides when to climb the ladder.', {
    x: M, y: 1.72, w: CW, h: 0.45,
    fontFace: B, fontSize: 16.5, color: MUTED, valign: 'top', margin: 0, isTextBox: true,
  });

  codeBlock(s, {
    y: 2.3, w: 10.9, h: 4.0,
    lines: [
      [['// text first', CM]],
      [['await ', KW], ['human.', PL], ['text', FN], ['(question);', PL]],
      [['let', KW], [' reply = ', PL], ['await ', KW], ['human.', PL], ['waitForReply', FN], ['(', PL], ['20_000', NU], [');', PL]],
      [['if', KW], [' (reply) ', PL], ['return', KW], [' { decision: reply };', PL]],
      [],
      [['// nothing came back — pick up the phone', CM]],
      [['await ', KW], ['human.', PL], ['call', FN], ['(question);', PL]],
      [['reply = ', PL], ['await ', KW], ['human.', PL], ['waitForReply', FN], ['(', PL], ['90_000', NU], [');', PL]],
      [['return', KW], [' { decision: reply ?? SAFE_DEFAULT };', PL]],
    ],
  });

  caption(s, 'Condensed from ' + APP_SRC + '/agent/ask-human.ts — full source is public: github.com/johnpapa/twilio-agents-on-watch. The real one also streams each step to the UI.', 6.5);
  s.addNotes(
    '[3:03-3:17]  Alt-tab back to the deck.\n\n' +
    '"Curious what\'s behind the magic of that escalation ladder? Here\'s ' +
    'some of that code — send a message, and wait — and if nothing comes ' +
    'back, place a call and wait again. It\'s just a few lines, and the ' +
    'agent decides when to call it."',
  );
}

// Defined here, ahead of slide 9, because slide 9 needs fitsCard() for its
// off-canvas ghost copy of card 1 (see the comment on that call below).
const FITS_CARDS = [
  ['build', '🛠️', 'Custom agents', 'Asking a human is just another tool. That’s the demo you watched.'],
  ['code', '⌨️', 'Agentic tools', 'It stops and waits. A hook texts you. Your reply is the decision.'],
];

function fitsChrome(s) {
  crumbs(s, [0, 1, 2, 3, 4]); // cumulative -- see the note on slide 9's crumbs call
  title(s, 'So where does this actually go?', 0.9, 'fitsTitle');
}

// `highlighted` marks whichever card the talk track is on right now -- not
// tied to card index, so the spotlight can move from card 1 to card 2 as
// the narration does, the same way Morph carries anything else across a
// slide pair. objectNames stay keyed to `id`, not to highlight state, so
// Morph still matches each card to itself and just animates the color
// change along with everything else.
function fitsCard(s, i, x, highlighted = false) {
  const [id, icon, head, body] = FITS_CARDS[i];
  s.addShape(pres.ShapeType.roundRect, {
    x, y: 2.55, w: CARD_W, h: 3.05,
    fill: { color: highlighted ? CARD_HI : CARD },
    line: { color: highlighted ? RED : '2A3646', width: highlighted ? 1.5 : 1 },
    rectRadius: 0.1, objectName: id + 'FitBox',
  });
  s.addText(icon, {
    x: x + 0.3, y: 2.82, w: 0.9, h: 0.65,
    fontFace: B, fontSize: 30, valign: 'middle', margin: 0, isTextBox: true,
    objectName: id + 'FitIcon',
  });
  s.addText(head, {
    x: x + 0.3, y: 3.58, w: CARD_W - 0.6, h: 0.6,
    fontFace: H, fontSize: 19, bold: true, color: WHITE,
    valign: 'top', margin: 0, isTextBox: true, objectName: id + 'FitHead',
  });
  s.addText(body, {
    x: x + 0.3, y: 4.26, w: CARD_W - 0.6, h: 1.2,
    fontFace: B, fontSize: 15, color: MUTED, lineSpacing: 20,
    valign: 'top', margin: 0, isTextBox: true, objectName: id + 'FitBody',
  });
}

// The payoff line. Not a pitch and not product advice -- the audience is
// developers at a meetup, and what they want is "this is reusable", not
// "here is what a vendor should ship."
function fitsPayoff(s) {
  s.addText(
    [
      { text: 'Same ladder every time. ', options: { color: DIM } },
      {
        text: 'Only the wiring changes — the escalation itself is about twenty lines.',
        options: { color: MUTED, bold: true },
      },
    ],
    {
      x: M, y: 5.95, w: CW, h: 0.5,
      fontFace: B, fontSize: 14, italic: true, valign: 'top',
      margin: 0, isTextBox: true, objectName: 'fitsPayoff',
    },
  );
}

// Card 1's resting position once card 2 joins it as a centered pair.
// Computed here (not down by slide 10b) so slide 9's off-canvas ghost and
// slide 10a's real card both land on the same spot card 1 keeps for the
// rest of the section -- one shared position, not three copies that can
// drift out of sync.
const FITS_PAIR_GAP = 0.7;
const FITS_PAIR_X0 = (W - (CARD_W * 2 + FITS_PAIR_GAP)) / 2;
const FITS_PAIR_X1 = FITS_PAIR_X0 + CARD_W + FITS_PAIR_GAP;

/* --------------------------------------------- 9. The call, in code */
{
  const s = slide();
  // Cumulative, like the ladder slides -- a step that un-lights while
  // another lights at the same moment is what made the morphed halo read
  // as swapping colors with its neighbor instead of just sliding over.
  // All five, not four: by this slide the live demo has already run to
  // completion, including your own reply, so the ladder is fully walked --
  // this is the recap of everything that just happened, not a step behind
  // it. Completing it here, not on slide 10, keeps the ladder's payoff on
  // the slide that's still telling its story.
  crumbs(s, [0, 1, 2, 3, 4]);
  title(s, 'A real phone call is one API call.');
  s.addText('Twilio’s Voice API — inline TwiML, nothing to host, no public URL, no webhook to misconfigure.', {
    x: M, y: 1.72, w: CW, h: 0.45,
    fontFace: B, fontSize: 16.5, color: MUTED, valign: 'top', margin: 0, isTextBox: true,
  });

  // Off-canvas ghost of "where this fits" card 1, parked clear of the left
  // edge (a fixed offset from the slide boundary, not from FITS_PAIR_X0 --
  // that landing spot moved when card 1 started arriving already in its
  // paired position, and tying the ghost to it by a fixed inset nearly put
  // part of the card back on screen here) with the exact same styling it
  // has for real on slide 10. Diagnosed and fixed against a real
  // PowerPoint-saved file: leaving buildFitBox/Icon/Head/Body unmatched on
  // this slide let Morph's fallback pair slide 9's own unmatched codePanel
  // with them by visual similarity (a rounded rect is a rounded rect), so
  // the code panel's border visibly morphed into the card's border on
  // 9->10. Giving every one of slide 10's named shapes a same-named partner
  // here -- even an off-screen one -- removes the ambiguity: codePanel has
  // nothing left to be mistaken for, and card 1 gets a clean slide-in from
  // the left as a bonus. Highlighted to match its slide-10 landing state,
  // so that -- not just its fill/line, its position too -- doesn't have to
  // visibly snap into place on arrival.
  fitsCard(s, 0, -CARD_W - 0.7, true);

  codeBlock(s, {
    y: 2.3, w: 10.9, h: 3.5, objectName: 'codePanel',
    lines: [
      [['const', KW], [' VOICE = ', PL], ["'Google.en-US-Chirp3-HD-Kore'", ST], [';', PL]],
      [],
      [['await ', KW], ['client.calls.', PL], ['create', FN], ['({', PL]],
      [['  to,', PL]],
      [['  from: ', PL], ['TWILIO_NUMBER', FN], ['(),', PL]],
      [['  twiml: `', ST], ['<Response>', XM]],
      [['    <Say voice=', XM], ['"${VOICE}"', ST], ['>${question}</Say>', XM]],
      [['  </Response>', XM], ['`,', ST]],
      [['});', PL]],
    ],
  });

  // The two-networks point lives on the "finds you" build, where the channels
  // are introduced -- not here. This slide is about one call and one API.
  s.addText(
    [
      { text: 'No webhook, no public URL — inline in the request. ', options: { color: MUTED, bold: true } },
      {
        text: 'Condensed from ' + APP_SRC + '/twilio/voice.ts — full source is public: github.com/johnpapa/twilio-agents-on-watch.',
        options: { color: DIM },
      },
    ],
    {
      x: M, y: 6.1, w: CW, h: 0.5,
      fontFace: B, fontSize: 14, italic: true, valign: 'top',
      margin: 0, isTextBox: true,
    },
  );
  s.addNotes(
    '[3:17-3:39]\n\n' +
    '"The phone call itself is one API call: inline TwiML — using ' +
    'Google\'s generative voice. The agent uses ' +
    'Twilio\'s Messages API for texting, Voice API for ' +
    'the call — instead of guessing which network each rides on, I asked ' +
    'their MCP server. Result: WhatsApp and a real call, two networks, on ' +
    'purpose."',
  );
}

// 10a — first card only. Lands directly in its slide-10b paired position
// (not the old left-aligned COL[0]) and highlighted, matching slide 9's
// ghost -- card 1 doesn't move or restyle again once it's on screen, only
// card 2 joins it. Highlighted here because this is the card the talk
// track is actually on right now ("if you build a custom agent...").
{
  const s = slide();
  fitsChrome(s);
  fitsCard(s, 0, FITS_PAIR_X0, true);
  s.addNotes(
    '[3:39-3:50]\n\n' +
    '"There are two places where you can use this. First: if you build a ' +
    'custom agent, asking a human is just another tool — that is what you saw."',
  );
}

// 10b — second card joins, and the payoff line. Centered as a pair rather
// than left-aligned in the old three-column grid's first two slots -- with
// only two cards now, that grid read as "a card went missing." Card 1's
// highlight moves to card 2 here, not because card 2 matters more, but
// because the talk track has moved on to it ("...it's just as useful in
// agentic tools").
{
  const s = slide();
  fitsChrome(s);
  fitsCard(s, 0, FITS_PAIR_X0, false);
  fitsCard(s, 1, FITS_PAIR_X1, true);
  fitsPayoff(s);
  s.addNotes(
    '[3:50-4:07]\n\n' +
    '"Second: it\'s just as useful in agentic tools — coding agents, ' +
    'workflow tools, anything that stops and waits on a person. A hook can ' +
    'text you and hand back the answer, so it keeps going instead of just ' +
    'waiting."\n\n' +
    'If asked "was that the hook?": no. The demo is a custom agent. The hook ' +
    'is a separate way in to the same escalation, in ' + APP_SRC + '/hooks/README.md.',
  );
}

/* --------------------- 11a-c. Twilio's AI tooling — MORPH build */
// Same reasoning as the "where this fits" cards: three rows of "here's what
// it caught" land better one at a time than as a wall of text the room has
// to triage on its own.
const TOOLING_ROWS = [
  ['auth', GREEN, '✓', 'Confirmed the auth pattern',
    'API Key, never the Auth Token — their Skill calls that the most common leak in production.'],
  ['hours', AMBER, '!', 'Caught a real gap in my code',
    'Calls are only allowed 8am–9pm where the recipient is, and need consent. Mine checked neither.'],
  ['sandbox', AMBER, '!', 'Caught the Sandbox limits',
    '1 msg/sec, 50 a day on trial — and the join expires after 72 hours, silently.'],
];

function toolingChrome(s) {
  title(s, 'I built this with Twilio’s AI tooling.', 0.9, 'toolingTitle');
  s.addText(
    'Skills and a hosted MCP server, public beta since May — free for you too, no account or API key needed.',
    {
      x: M, y: 1.85, w: CW, h: 0.45,
      fontFace: B, fontSize: 16.5, color: MUTED, valign: 'top', margin: 0, isTextBox: true,
      objectName: 'toolingSub',
    },
  );
}

function toolingRow(s, i) {
  const [id, color, mark, head, body] = TOOLING_ROWS[i];
  const y = 2.55 + i * 1.25;
  s.addShape(pres.ShapeType.ellipse, {
    x: M, y: y + 0.04, w: 0.46, h: 0.46,
    fill: { color: INK }, line: { color, width: 1.5 },
    objectName: id + 'RowDot',
  });
  s.addText(mark, {
    x: M, y: y + 0.04, w: 0.46, h: 0.46,
    fontFace: H, fontSize: 15, bold: true, color,
    align: 'center', valign: 'middle', margin: 0, isTextBox: true,
    objectName: id + 'RowMark',
  });
  s.addText(head, {
    x: 1.58, y, w: 10.8, h: 0.4,
    fontFace: H, fontSize: 18, bold: true, color: WHITE, margin: 0, isTextBox: true,
    objectName: id + 'RowHead',
  });
  s.addText(body, {
    x: 1.58, y: y + 0.42, w: 10.5, h: 0.65,
    fontFace: B, fontSize: 14, color: MUTED, lineSpacing: 18,
    margin: 0, isTextBox: true, objectName: id + 'RowBody',
  });
}

// 11a — the auth row (the confirmation, before the two gaps).
{
  const s = slide();
  toolingChrome(s);
  toolingRow(s, 0);
  s.addNotes(
    '[4:07-4:21]\n\n' +
    '"I got curious whether Twilio\'s tooling would catch something I ' +
    'would miss. Twilio publishes Skills ' +
    'for coding agents — the same content behind their developer kit, ' +
    'I\'ll drop that link at the end — so ' +
    'I built against those. First thing: they confirmed my auth pattern."',
  );
}

// 11b — the quiet-hours gap joins.
{
  const s = slide();
  toolingChrome(s);
  toolingRow(s, 0);
  toolingRow(s, 1);
  s.addNotes(
    '[4:21-4:29]\n\n' +
    '"Then they caught something I would have shipped: no quiet-hours or ' +
    'consent handling on outbound calls. That\'s just being respectful."',
  );
}

// 11c — the Sandbox-limits gap and the caption.
{
  const s = slide();
  toolingChrome(s);
  toolingRow(s, 0);
  toolingRow(s, 1);
  toolingRow(s, 2);
  caption(s, 'Skills caught the bugs above. Their MCP server is what picked WhatsApp and a phone call, back on the call slide.', 6.45, 'toolingCaption');
  s.addNotes(
    '[4:29-4:47]  Do not rush it.\n\n' +
    '"And the Sandbox throughput limits. Between these three, their Skills ' +
    'confirmed one pattern and caught two real bugs in my Twilio code. And you already ' +
    'heard where their MCP server came in: picking which networks to use. ' +
    'Different tools, different jobs. That is the best endorsement I can ' +
    'give either one."',
  );
}

/* ------------------------------------------ 12. Try it yourself + close */
// The bookend headline, shared verbatim across all three closing-build
// steps so Morph treats it as one continuous object rather than three
// separate ones -- it never moves, only what joins it changes.
function closeBookend(s) {
  s.addText('Nobody was watching the agent.', {
    x: M, y: 1.15, w: CW, h: 0.7,
    fontFace: H, fontSize: 34, bold: true, color: DIM, margin: 0, isTextBox: true,
    objectName: 'closeBookend',
  });
}

function closeFindsYou(s) {
  s.addText(
    [
      { text: 'Now it comes and ', options: { color: WHITE } },
      { text: 'finds you.', options: { color: GREEN } },
    ],
    {
      x: M, y: 1.92, w: CW, h: 0.85,
      fontFace: H, fontSize: 44, bold: true, margin: 0, isTextBox: true,
      objectName: 'closeFindsYou',
    },
  );
}

async function buildClosingSlides(hasQr) {
  // Step A -- the bookend alone. Slide 1 opened on this exact line; it
  // reappears here, unaccompanied, before anything resolves it.
  {
    const s = slide();
    closeBookend(s);
    s.addNotes(
      '[4:47-4:50]\n\n' +
      '"We started with nobody watching the agent."',
    );
  }

  // Step B -- "finds you" lands. closeBookend is untouched (same position,
  // same objectName) so Morph has nothing to do with it; closeFindsYou is
  // the only new object on this slide, and with nothing else left unmatched
  // it fades in cleanly instead of risking the kind of mismatch that hit
  // the crumbDot/RowDot pair (see transitions.py).
  {
    const s = slide();
    closeBookend(s);
    closeFindsYou(s);
    s.addNotes(
      '[4:50-4:56]\n\n' +
      '"Now it comes and finds you."',
    );
  }

  // Step C -- everything else: the subtitle, the optional invitation, the course
  // CTA, the close.
  const s = slide();
  closeBookend(s);
  closeFindsYou(s);
  s.addText('It texts. If nothing comes back, it calls. Either way, a human decides.', {
    x: M, y: 2.82, w: CW, h: 0.45,
    fontFace: B, fontSize: 16.5, color: MUTED, valign: 'top', margin: 0, isTextBox: true,
  });

  // With a QR on the right, everything on the left has to stop short of it.
  const textW = hasQr ? CW - 2.5 : CW;

  if (hasQr) {
    s.addText(
      [
        { text: 'It’s still running. ', options: { color: AMBER, bold: true } },
        { text: 'Scan, or text ', options: { color: MUTED } },
        { text: SANDBOX_JOIN_CODE, options: { color: WHITE, bold: true } },
        { text: '  to  ', options: { color: MUTED } },
        { text: SANDBOX_NUMBER, options: { color: WHITE, bold: true } },
        { text: '.', options: { color: MUTED } },
      ],
      {
        x: M, y: 3.3, w: textW, h: 0.4,
        fontFace: B, fontSize: 14.5, valign: 'top', margin: 0, isTextBox: true,
      },
    );
  }

  // The QR sits clear of the text column, on a white plate so it scans off a
  // projector -- a bare code on near-black inverts and many phones refuse it.
  if (hasQr) {
    const qrSize = 1.85;
    const qrX = W - M - qrSize;
    s.addShape(pres.ShapeType.roundRect, {
      x: qrX - 0.14, y: 3.74, w: qrSize + 0.28, h: qrSize + 0.28,
      fill: { color: WHITE }, line: { color: WHITE, width: 1 }, rectRadius: 0.08,
    });
    s.addImage({ path: QR_FILE, x: qrX, y: 3.88, w: qrSize, h: qrSize });
    s.addText('Scan to join', {
      x: qrX - 0.14, y: 5.92, w: qrSize + 0.28, h: 0.28,
      fontFace: B, fontSize: 13, color: MUTED, align: 'center',
      margin: 0, isTextBox: true,
    });
  }

  s.addShape(pres.ShapeType.roundRect, {
    x: M, y: 3.88, w: textW, h: 1.52,
    fill: { color: '13251F' }, line: { color: GREEN, width: 1.5 }, rectRadius: 0.1,
  });
  s.addText('THE DEVELOPER JOURNEY — FREE, HANDS-ON', {
    x: M + 0.5, y: 4.15, w: 8, h: 0.3,
    fontFace: H, fontSize: 13, bold: true, color: GREEN,
    charSpacing: 1.4, margin: 0, isTextBox: true,
  });
  s.addText('Five lessons. About 100 minutes. Zero to a real phone call.', {
    x: M + 0.5, y: 4.53, w: textW - 1.0, h: 0.5,
    fontFace: H, fontSize: 20, bold: true, color: WHITE, margin: 0, isTextBox: true,
  });

  s.addText('github.com/johnpapa/twilio-agents-on-watch', {
    x: M, y: 5.65, w: textW, h: 0.45,
    fontFace: B, fontSize: 20, bold: true, color: GREEN, margin: 0, isTextBox: true,
  });
  s.addText('Every pattern in the demo is in there too — same escalation, same two channels.', {
    x: M, y: 6.14, w: textW, h: 0.4,
    fontFace: B, fontSize: 15, color: MUTED, margin: 0, isTextBox: true,
  });

  s.addNotes(
    '[4:56-5:12]\n\n' +
    '"Build this yourself — there\'s a free course: five ' +
    'lessons, about a hundred minutes, zero to a real call, ' +
    'same developer kit I mentioned earlier, same Twilio Skills and MCP server.\n\n' +
    'Nobody was watching the agent... now it comes and finds you. Thank you."\n\n' +
    'END HERE',
  );
}

/* ----------------------------------------- Appendix divider (Q&A backup) */
// A section break, same visual family as the DEMO cue card (slide 7) --
// dot + big centered word -- so it's unmistakable on the projector that
// everything past this point is backup material, not a continuation of
// the timed talk.
function buildAppendixDividerSlide() {
  const s = slide();
  s.addShape(pres.ShapeType.ellipse, {
    x: W / 2 - 0.13, y: 2.55, w: 0.26, h: 0.26, fill: { color: RED },
  });
  s.addText('APPENDIX', {
    x: 0, y: 3.05, w: W, h: 1.3,
    fontFace: H, fontSize: 66, bold: true, color: WHITE,
    align: 'center', charSpacing: 5, margin: 0, isTextBox: true,
  });
  s.addText('Q&A backup — not part of the talk', {
    x: 0, y: 4.35, w: W, h: 0.5,
    fontFace: B, fontSize: 18, color: MUTED,
    align: 'center', margin: 0, isTextBox: true,
  });
  s.addNotes(
    'Section break -- only reached if you deliberately advance past the closing slide during Q&A.\n\n' +
    'Three slides follow: wantsToHold/sendTheNotice (what actually happens with a classified reply), ' +
    'classifyDecision (how a messy reply gets read in the first place), then why a model is needed ' +
    'at all (the two places Claude actually decides something, and the Vercel AI SDK plumbing). ' +
    'Advance to whichever one answers what was actually asked.',
  );
}

/* --------------------- Appendix: applying the decision (Q&A backup) */
// Not part of the timed talk -- lives right after the closing slide, before
// the classifyDecision appendix slide, no Morph (see transitions.py).
// Pulled up only if someone in Q&A asks what actually happens once a reply
// has been read as send/hold/unclear -- the real consequence, not just the
// classification.
function buildAppendixWantsToHoldSlide() {
  const s = slide();
  kicker(s, 'APPENDIX — Q&A BACKUP, NOT PART OF THE TALK', { y: 1.0 });
  title(s, 'Applying the decision', 1.35);
  s.addText(
    'A classified reply becomes a real outcome — who’s notified now, who waits until morning.',
    {
      x: M, y: 2.2, w: CW, h: 0.45,
      fontFace: B, fontSize: 16.5, color: MUTED, valign: 'top', margin: 0, isTextBox: true,
    },
  );

  codeBlock(s, {
    y: 2.75, w: 10.9, h: 3.55,
    lines: [
      [['function', KW], [' wantsToHold', FN], ['(decision) {', PL]],
      [['  const', KW], [' kind = ', PL], ['classifyDecision', FN], ['(decision);', PL]],
      [['  return', KW], [' kind === ', PL], ["'hold'", ST], [' || kind === ', PL], ["'unclear'", ST], [';', PL]],
      [['}', PL]],
      [['if', KW], [' (', PL], ['wantsToHold', FN], ['(decision)) {', PL]],
      [['  // 8,264 awake → notified now, 4,136 asleep → held until 8am', CM]],
      [['} ', PL], ['else', KW], [' {', PL]],
      [['  // all 12,400 → notified now', CM]],
      [['}', PL]],
    ],
  });

  caption(
    s,
    'Condensed from ' + APP_SRC + '/agent/tools.ts (sendTheNotice) and decision.ts. wantsToHold() is a thin wrapper — classifyDecision, on the next slide, is where the real matching happens.',
    6.5,
  );

  s.addNotes(
    'APPENDIX — pull this up only if asked what actually happens with the classified reply.\n\n' +
    '"wantsToHold is deliberately thin — the interesting logic already ran in classifyDecision. ' +
    'This is the moment a text message becomes a real consequence: the people who are awake right ' +
    'now get notified immediately either way, and the only thing the human\'s answer changes is ' +
    'whether the sleeping ones get woken up now or wait until 8am their time."\n\n' +
    'Natural follow-up: the next appendix slide has classifyDecision -- go there if they ask ' +
    'how a messy reply gets read in the first place.',
  );
}

/* ------------------------- Appendix: reading a messy answer (Q&A backup) */
// Not part of the timed talk -- lives after the closing slide, no Morph
// (see transitions.py), pulled up only if someone in Q&A asks how a real,
// messy reply gets handled instead of the two exact phrases the SMS
// suggests.
function buildAppendixSlide() {
  const s = slide();
  kicker(s, 'APPENDIX — Q&A BACKUP, NOT PART OF THE TALK', { y: 1.0 });
  title(s, 'Reading a messy answer', 1.35);
  s.addText(
    'The text suggests “hold them” or “send all” — a real reply is never that clean.',
    {
      x: M, y: 2.2, w: CW, h: 0.45,
      fontFace: B, fontSize: 16.5, color: MUTED, valign: 'top', margin: 0, isTextBox: true,
    },
  );

  codeBlock(s, {
    y: 2.75, w: 10.9, h: 3.55,
    lines: [
      [['// "nah let it wait", "go for it" — not just the two exact phrases', CM]],
      [['const', KW], [' SEND_WORDS = ', PL], ['/\\b(all|now|go|send it|ship it|…)\\b/i', ST], [';', PL]],
      [['const', KW], [' HOLD_WORDS = ', PL], ['/\\b(hold|wait|morning|keep them|…)\\b/i', ST], [';', PL]],
      [],
      [['function', KW], [' classifyDecision', FN], ['(text) {', PL]],
      [['  if', KW], [' (saysSend && !saysHold) ', PL], ['return', KW], [" 'send';", ST]],
      [['  if', KW], [' (saysHold && !saysSend) ', PL], ['return', KW], [" 'hold';", ST]],
      [['  return', KW], [" 'unclear';", ST], ['  // → ask again, don’t guess', CM]],
      [['}', PL]],
    ],
  });

  caption(
    s,
    'Condensed from ' + APP_SRC + '/agent/decision.ts. The real word lists are longer, plus a “cancel” outcome and a NEGATES_HOLD check so “don’t hold them, send now” isn’t misread by the literal word “hold”.',
    6.5,
  );

  s.addNotes(
    'APPENDIX — pull this up only if asked how the agent handles an unclear reply.\n\n' +
    '"The text suggests two exact phrases, but nobody actually talks like that. ' +
    'This function reads a reply as a clear send, a clear hold, or unclear. On unclear, ' +
    'askHuman doesn\'t guess -- it texts back asking the person to be clearer, and tries ' +
    'again, up to twice, before it falls back to holding. Waking people is the mistake you ' +
    'can\'t undo, so that\'s the side it errs on."\n\n' +
    'If there\'s time and you want to actually prove it rather than just describe it: ' +
    'this is safe to demo live. Run it again, and when the text arrives, reply with ' +
    'something genuinely ambiguous ("k", "maybe") -- you\'ll get the clarification text ' +
    'back in real time, then reply clearly to finish the run.',
  );
}

/* --------------------- Appendix: why a model at all (Q&A backup) */
// Not part of the timed talk -- lives after the other two appendix slides,
// no Morph (see transitions.py). The previous two slides show how
// deterministic the tools themselves are; this is the payoff slide for a
// dev in the room wondering "so where's the actual AI in this."
function buildAppendixWhyModelSlide() {
  const s = slide();
  kicker(s, 'APPENDIX — Q&A BACKUP, NOT PART OF THE TALK', { y: 1.0 });
  title(s, 'Why a model, not an if-statement', 1.35);
  s.addText(
    'Every tool you just saw is plain, deterministic code. Only two calls in this repo are AI.',
    {
      x: M, y: 2.2, w: CW, h: 0.45,
      fontFace: B, fontSize: 16.5, color: MUTED, valign: 'top', margin: 0, isTextBox: true,
    },
  );

  codeBlock(s, {
    y: 2.75, w: 10.9, h: 3.55,
    lines: [
      [['// agent/index.ts -- the only two places a real decision happens', CM]],
      [],
      [['streamText', FN], ['({ model: ', PL], ['anthropic', FN], ['(MODEL), system: SYSTEM_PROMPT, tools });', PL]],
      [['// Vercel AI SDK\'s tool-calling loop -- decides to escalate, not an if-statement', CM]],
      [],
      [['generateText', FN], ['({ model: ', PL], ['anthropic', FN], ['(MODEL), prompt: runSummary + question });', PL]],
      [['// answerFollowUp() -- the closing Q&A reply, generated from real numbers', CM]],
    ],
  });

  caption(
    s,
    'Condensed from ' + APP_SRC + '/agent/index.ts (runAgent + answerFollowUp). Both calls go through the Vercel AI SDK\'s anthropic() provider -- same tool-calling loop, different tools each time.',
    6.5,
  );

  s.addNotes(
    'APPENDIX — pull this up only if asked where the actual AI is, or why a model is needed at all.\n\n' +
    '"checkAudience, askHuman, sendTheNotice -- every tool you just saw -- are plain TypeScript. ' +
    'You could write all three with zero AI. The model does exactly two things code can\'t: ' +
    'it reads checkAudience\'s plain numbers against the system prompt and decides, on its own, ' +
    'that this run isn\'t its call to make -- that\'s the streamText call. And afterward, when ' +
    'someone texts a follow-up question, generateText answers it from the real run summary, ' +
    'not a canned string -- ask it something you didn\'t rehearse and it\'ll actually answer."\n\n' +
    'If asked about the SDK specifically: "streamText and generateText are both Vercel AI SDK -- ' +
    'the vendor-neutral tool-calling loop that turns three tool definitions into a real agent and ' +
    'streams every call to the UI. anthropic(MODEL) is just the provider plugged into it, which is ' +
    'why swapping models would be a one-line change."',
  );
}

// The QR has to exist on disk before the closing slide can place it, and
// QRCode.toFile is async in a CommonJS file with no top-level await -- so
// the last slide and the write are chained rather than run inline.
writeJoinQr()
  .then((hasQr) => buildClosingSlides(hasQr))
  .then(() => buildAppendixDividerSlide())
  .then(() => buildAppendixWantsToHoldSlide())
  .then(() => buildAppendixSlide())
  .then(() => buildAppendixWhyModelSlide())
  .then(() => pres.writeFile({ fileName: 'nobodys-watching-the-agent.pptx' }))
  .then((f) => console.log('wrote', f))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
