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
import '../env.js';
import { sendMessage } from '../twilio/messaging.js';
import { pollForReply } from '../agent/ask-human.js';
import { placeEscalationCall } from '../twilio/voice.js';
import { PRESENTER_NUMBER } from '../twilio/client.js';

/** How long to wait for a text reply before escalating to a call. */
const WAIT_MS = Number(process.env.HOOK_WAIT_MS ?? 120_000);
/** How long to wait after the call before giving up and handing control back. */
const POST_CALL_WAIT_MS = Number(process.env.HOOK_POST_CALL_WAIT_MS ?? 120_000);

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

/** One-line summary of what the agent wants to do, for the text body. */
export function describeToolCall(toolName: string, toolInput: unknown): string {
  if (toolInput && typeof toolInput === 'object') {
    const input = toolInput as Record<string, unknown>;
    const detail = input.command ?? input.file_path ?? input.path ?? input.url;
    if (typeof detail === 'string') {
      const trimmed = detail.length > 300 ? `${detail.slice(0, 300)}…` : detail;
      return `${toolName}: ${trimmed}`;
    }
  }
  return toolName;
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

function emit(decision: Decision, reason: string): void {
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

async function main(): Promise<void> {
  const raw = await readStdin();
  const event = JSON.parse(raw) as { tool_name?: string; tool_input?: unknown };
  const what = describeToolCall(event.tool_name ?? 'a tool', event.tool_input);

  const to = PRESENTER_NUMBER();
  const question = `Your agent wants to run: ${what}. Reply yes or no.`;
  const sentAt = new Date();
  await sendMessage(to, `Your agent wants to run:\n\n${what}\n\nReply "yes" or "no".`);

  let reply = await pollForReply({
    from: to,
    since: sentAt,
    timeoutMs: WAIT_MS,
    intervalMs: 2500,
  });

  // Same second rung as the demo agent: silence is ambiguous, so try the other
  // channel rather than deciding on the human's behalf. Without this the hook
  // was only the first rung of the ladder, which is not what the talk claims.
  let via = 'text';
  if (!reply) {
    await placeEscalationCall(to, question);
    via = 'a phone call';
    reply = await pollForReply({
      from: to,
      since: sentAt,
      timeoutMs: POST_CALL_WAIT_MS,
      intervalMs: 2500,
    });
  }

  const decision = decisionFromReply(reply?.body);
  if (decision === 'ask') {
    emit('ask', 'No reply to the text or the call -- falling back to the normal prompt.');
    return;
  }
  const said = `Human replied "${reply?.body?.trim()}" after ${via}.`;
  if (decision === 'deny') {
    // Claude reads this reason, so tell it what to do with "yes, but ...".
    emit('deny', `${said} This was not approved as written. If the reply asks for a change, make it and ask again. If it says no, don't do this another way.`);
    return;
  }
  emit(decision, said);
}

// Never take the agent down. A broken hook should hand control back to the
// normal permission prompt, not crash the session or silently allow.
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop() ?? '')) {
  main().catch((err) => {
    emit('ask', `Escalation hook failed (${err instanceof Error ? err.message : err}).`);
  });
}
