#!/usr/bin/env -S npx tsx
/**
 * The demo's escalation, as a Claude Code hook.
 *
 * The app in this repo is a custom agent: we own the loop, so `askHuman` is
 * just a tool. This file is the same idea pointed at a coding agent you did
 * not write. Claude Code fires `PreToolUse` before a tool call runs and lets
 * the hook decide whether it proceeds -- so the hook can text you, wait, and
 * hand your answer back as the decision. The agent keeps going instead of
 * blocking on a terminal nobody is watching.
 *
 * Wire it up in .claude/settings.json:
 *
 *   {
 *     "hooks": {
 *       "PreToolUse": [
 *         {
 *           "matcher": "Bash",
 *           "hooks": [
 *             { "type": "command",
 *               "command": "npx tsx /abs/path/to/solution/src/hooks/ask-human-hook.ts" }
 *           ]
 *         }
 *       ]
 *     }
 *   }
 *
 * Needs the same .env as the demo (Twilio API key + secret, the WhatsApp
 * sandbox joined from PRESENTER_PHONE_NUMBER).
 *
 * NOT WIRED INTO THE FIVE-MINUTE DEMO, on purpose -- see hooks/README.md for
 * why the live demo stays a custom agent.
 */
import { realpathSync } from 'node:fs';
import { createServer } from 'node:net';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import '../env.js';
import { listInboundSince, sendMessage } from '../twilio/messaging.js';
import { placeEscalationCall } from '../twilio/voice.js';
import { PRESENTER_NUMBER } from '../twilio/client.js';

/** How long to wait for a text reply before escalating to a call. */
const WAIT_MS = Number(process.env.HOOK_WAIT_MS ?? 120_000);
/** How long to wait after the call before giving up and handing control back. */
const POST_CALL_WAIT_MS = Number(process.env.HOOK_POST_CALL_WAIT_MS ?? 120_000);
/** How long to wait while another question is out. Claude Code stops a hook after 10 minutes. */
const TURN_WAIT_MS = 300_000;
/** WhatsApp takes 1,600 characters. This leaves room for the words around it. */
const MAX_SHOWN = 1200;
/** Enough of a command to recognise it on a call. The text has all of it. */
const MAX_SPOKEN = 200;
/** Any free port works. Whichever hook holds it is the one asking. */
const TURN_PORT = 47913;

export type Decision = 'allow' | 'deny' | 'ask';

const YES = '(?:y|yes|yep|yeah|ok|okay|go|go ahead|do it|approved?|allow|ship it)';
/** The whole reply has to be a yes, with room for "yes, do it" and "yes please". */
const PLAIN_YES = new RegExp(`^${YES}(?: (?:${YES}|please|thanks|thank you))*$`);

/**
 * Map a free-text reply to a permission decision.
 *
 * Deliberately conservative: only a plain yes is `allow`. "Yes, but keep the
 * newest backup" starts with yes, and isn't a yes to the command as written.
 * Everything else is `deny`, and silence becomes `ask` (falls back to Claude
 * Code's normal prompt). A hook that fails open would be a very expensive bug.
 */
export function decisionFromReply(reply: string | null | undefined): Decision {
  if (!reply) return 'ask';
  const words = reply
    .toLowerCase()
    .replace(/[\s.,!]|👍[🏻-🏿]?/gu, ' ')
    .replace(/ +/g, ' ')
    .trim();
  return PLAIN_YES.test(words) ? 'allow' : 'deny';
}

/**
 * Everything the agent wants to do, for the text body. Nothing is cut or left
 * out, because a yes approves all of it. The one exception is Claude's own
 * description of a shell command, which could make a risky command sound safe.
 */
export function describeToolCall(toolName: string, toolInput: unknown): string {
  if (!toolInput || typeof toolInput !== 'object') return toolName;
  const { ...input } = toolInput as Record<string, unknown>;
  if (/^(Bash|PowerShell)$/.test(toolName) && typeof input.command === 'string') delete input.description;

  const fields = Object.entries(input);
  if (fields.length === 0) return toolName;
  const show = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));
  if (fields.length === 1) return `${toolName}: ${show(fields[0][1])}`;
  return [toolName, ...fields.map(([name, value]) => `${name}: ${show(value)}`)].join('\n');
}

export interface Answer {
  decision: Decision;
  reason: string;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * One question at a time, across every Claude Code session on this computer.
 * Replies don't say which question they answer, so with two out, one yes would
 * approve both. Holding a local port is the lock, because the system frees it
 * even if the hook is killed. Returns null when the wait runs out.
 */
async function takeTurn(waitMs: number, port: number): Promise<(() => void) | null> {
  const end = Date.now() + waitMs;
  for (;;) {
    // Hang up on anyone who connects, because an open connection would keep the
    // hook from exiting.
    const server = createServer((socket) => socket.destroy()).unref();
    const error = await new Promise<NodeJS.ErrnoException | null>((done) => {
      server.once('error', done);
      server.listen(port, '127.0.0.1', () => done(null));
    });
    if (!error) return () => server.close();
    if (error.code !== 'EADDRINUSE') throw error;
    if (Date.now() >= end) return null;
    await sleep(Math.min(500, waitMs));
  }
}

/** Text, wait, call, wait again. No answer is always `ask`, never `allow`. */
export async function askByPhone(
  event: { tool_name?: string; tool_input?: unknown; cwd?: string },
  { waitMs = WAIT_MS, postCallWaitMs = POST_CALL_WAIT_MS, turnMs = TURN_WAIT_MS, pollMs = 2500, port = TURN_PORT } = {},
): Promise<Answer> {
  if (!event.tool_name || !event.tool_input || typeof event.tool_input !== 'object') {
    return { decision: 'ask', reason: 'Nothing to show in a text -- falling back to the normal prompt.' };
  }
  const what = describeToolCall(event.tool_name, event.tool_input);
  const who = event.cwd ? `Your agent in ${basename(event.cwd)}` : 'Your agent';
  const to = PRESENTER_NUMBER();

  const endTurn = await takeTurn(turnMs, port);
  if (!endTurn) {
    return { decision: 'ask', reason: 'Another question is still waiting for a reply -- falling back to the normal prompt.' };
  }
  try {
    // The code block below ends at the first ```, so a command can't have one.
    if (what.length > MAX_SHOWN || what.includes('```')) {
      await sendMessage(to, `${who} wants to use ${event.tool_name}, and a text can't show all of it. Please answer at your computer.`);
      return { decision: 'ask', reason: "A text can't show all of it -- falling back to the normal prompt." };
    }

    const sentAt = new Date();
    // In a code block, because WhatsApp hides the * and _ in plain text.
    await sendMessage(to, `${who} wants to run:\n\n\`\`\`${what}\`\`\`\n\nReply "yes" or "no".`);
    // Anything already here was sent before you could read this question.
    const earlier = new Set((await listInboundSince(sentAt, { from: to })).map((m) => m.sid));

    const newReplies = async () =>
      (await listInboundSince(sentAt, { from: to })).filter((m) => !earlier.has(m.sid)).map((m) => m.body);
    const waitForReply = async (ms: number): Promise<string | null> => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if ((await newReplies()).length > 0) {
          // Look once more, for people who send "yes" and "but not the newest"
          // as two texts. All of it has to be a yes.
          await sleep(pollMs);
          return (await newReplies()).join('\n');
        }
        await sleep(pollMs);
      }
      return null;
    };

    // Same second rung as the demo agent: silence is ambiguous, so try the other
    // channel rather than deciding on the human's behalf. Without this the hook
    // was only the first rung of the ladder, which is not what the talk claims.
    let via = 'text';
    let reply = await waitForReply(waitMs);
    if (reply === null) {
      const spoken = what.length > MAX_SPOKEN ? `${what.slice(0, MAX_SPOKEN)}. There's more, so read the text before you answer` : what;
      await placeEscalationCall(to, `${who} wants to run: ${spoken}. Reply yes or no.`);
      via = 'a phone call';
      reply = await waitForReply(postCallWaitMs);
    }

    const decision = decisionFromReply(reply);
    if (decision === 'ask') {
      return { decision, reason: 'No reply to the text or the call -- falling back to the normal prompt.' };
    }
    const said = `Human replied "${reply?.trim()}" after ${via}.`;
    if (decision === 'allow') return { decision, reason: said };
    // Claude reads this reason, so tell it what to do with "yes, but ...".
    return {
      decision,
      reason: `${said} This was not approved as written. If the reply asks for a change, make it and ask again. If it says no, don't do this another way.`,
    };
  } finally {
    endTurn();
  }
}

/**
 * True when this file was started, and not imported by a test. If this is
 * wrong, the hook says nothing and nobody is asked. So it ignores the
 * differences between two spellings of one path: links, slashes, upper case
 * and a missing `.ts`.
 */
export function startedDirectly(script: string | undefined, thisFile = fileURLToPath(import.meta.url)): boolean {
  const plain = (path: string) => {
    try {
      path = realpathSync(path);
    } catch {
      // Not a path on this computer, or it has no `.ts`. Compare it as typed.
    }
    return path.replace(/\\/g, '/').replace(/\.[cm]?[jt]s$/, '').toLowerCase();
  };
  return script !== undefined && plain(script) === plain(thisFile);
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

function emit({ decision, reason }: Answer): void {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    }),
  );
}

// Never take the agent down. A broken hook should hand control back to the
// normal permission prompt, not crash the session or silently allow.
if (startedDirectly(process.argv[1])) {
  readStdin()
    .then((raw) => askByPhone(JSON.parse(raw)))
    .catch((err): Answer => ({
      decision: 'ask',
      reason: `Escalation hook failed (${err instanceof Error ? err.message : err}).`,
    }))
    .then(emit);
}
