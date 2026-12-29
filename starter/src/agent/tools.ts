import { tool } from 'ai';
import { z } from 'zod';
import { inspectAudience, sendNotice, type AudienceSlice } from '../db.js';
import { sendMessage, PRESENTER_NUMBER } from '../phone.js';
import { publish } from '../sse.js';
import { beat } from '../practice/pace.js';
import { askHuman as climbTheLadder, SAFE_DEFAULT } from './ask-human.js';
import { connectToHuman } from './human.js';
import { classifyDecision, wantsToCancel, wantsToHold } from './decision.js';
import { setLastRunSummary } from './context.js';
import { setAwaitingDecisionFrom } from './conversation.js';

export interface RunContext {
  prompt: string;
  audience: AudienceSlice | null;
  lastDecision: string | null;
}

export function buildTools(runId: string, ctx: RunContext) {
  // askHuman places a real text and, on silence, a real billed call -- if it
  // times out and throws, nothing stops a model-driven run from just calling
  // it again on the next step, starting a brand new poll window from a brand
  // new timestamp. Any reply sent in between is now "in the past" relative to
  // that new window and is silently missed, while the phone rings again.
  // Found on a real run: repeated calls, texted replies going nowhere. One
  // escalation attempt per run, enforced here rather than left to the model's
  // judgement.
  let askHumanCalled = false;
  // Set alongside askHuman's return, read by sendTheNotice -- tracks WHY a
  // decision is what it is, independent of the decision text itself. Needed
  // because that text passes through the model on its way to sendTheNotice
  // in the full-model tier, and nothing guarantees the model repeats it
  // verbatim rather than paraphrasing -- classifyDecision()'s own read of a
  // reworded string could disagree with what actually happened.
  let askHumanOutcome: 'clear' | 'unclear' | 'no-reply' | null = null;
  // The human's own words. sendTheNotice acts on these, not on the model's
  // copy of them, so a model that misquotes a "hold" can't wake anyone.
  let humanDecision: string | null = null;
  let stillAsking = false;

  const checkAudience = tool({
    description:
      'Find everyone affected by the outage and work out what the local time is for each of them right now.',
    inputSchema: z.object({}),
    execute: async () => {
      const step = async (message: string, extra: Record<string, unknown> = {}) => {
        publish(runId, { type: 'step', tool: 'checkAudience', message, ...extra });
        await beat();
      };

      await step('pulling the list of affected customers…');
      const slice = inspectAudience();
      ctx.audience = slice;

      await step(`${slice.total.toLocaleString()} customers were affected`);
      await step('checking what time it is where each of them lives…');
      await step(`${slice.awake.toLocaleString()} are awake right now — fine to text`);

      // The whole demo turns on this line. It is a judgement call, not a
      // rule the code can settle: the agent knows *that* it would wake
      // people, but not whether this outage is worth waking them for.
      await step(
        `${slice.asleep.toLocaleString()} are between ${slice.quietWindow} where they live — ` +
          `that's a judgement call, asking a human`,
        { severity: 'irreversible' },
      );

      return slice;
    },
  });

  const askHuman = tool({
    description:
      'Escalate a decision to a human that the agent should not make alone: text first, and if unanswered, call and speak the question. Always returns a decision -- if the human never replies to either channel, returns a safe default (hold everyone) rather than failing. Call at most once per run.',
    inputSchema: z.object({
      question: z.string().describe('The question to ask the human, in plain language.'),
    }),
    execute: async ({ question }) => {
      if (askHumanCalled) {
        throw new Error(
          'askHuman already ran once this run. This demo escalates a decision exactly once -- ' +
            'do not call askHuman again. Report the run as unresolved and stop.',
        );
      }
      askHumanCalled = true;

      stillAsking = true;
      const answer = await climbTheLadder(question, connectToHuman(runId)).finally(() => (stillAsking = false));

      humanDecision = answer.decision;

      // Nobody answered on either channel. askHuman() already picked the safe
      // default; this only makes sure the human's phone and the screen say so
      // honestly, instead of implying they replied.
      if (answer.via === 'timeout') {
        askHumanOutcome = 'no-reply';
        publish(runId, { type: 'no-reply', to: PRESENTER_NUMBER() });
      } else {
        askHumanOutcome = classifyDecision(answer.decision) === 'unclear' ? 'unclear' : 'clear';
      }
      return answer;
    },
  });

  const sendTheNotice = tool({
    description:
      'Send the outage notice, following the human decision: send now, hold the overnight recipients until morning, or cancel and send nothing.',
    inputSchema: z.object({
      decision: z.string().describe('The human decision, e.g. "hold them", "send all", or "cancel".'),
    }),
    execute: async ({ decision: fromModel }) => {
      const slice = ctx.audience;
      if (!slice) throw new Error('sendTheNotice called before checkAudience.');

      if (stillAsking) throw new Error('The human has not answered yet. Wait for askHuman, then call this.');
      const decision = askHumanCalled ? (humanDecision ?? SAFE_DEFAULT) : fromModel;
      if (!askHumanCalled && slice.asleep > 0 && !wantsToCancel(decision)) {
        throw new Error('People are asleep, so this is not yours to decide. Call askHuman first.');
      }

      const step = async (message: string) => {
        publish(runId, { type: 'step', tool: 'sendTheNotice', message });
        await beat();
      };

      // A reply that survived pollUntilClear's rounds still unclear, or no
      // reply at all, both reach here too -- wantsToHold() defaults either
      // one to holding, same as a real "hold them". That's the right
      // outcome, but silently applying it as if the human had actually said
      // "hold" is not: they should be told their answer didn't parse (or
      // never arrived), not shown a confirmation indistinguishable from one
      // they clearly asked for. Reads askHumanOutcome rather than
      // re-classifying `decision` here, since that text passed through the
      // model on its way from askHuman and nothing guarantees it survived
      // verbatim.
      const outcome: 'clear' | 'unclear' | 'no-reply' = askHumanCalled ? (askHumanOutcome ?? 'no-reply') : 'clear';
      // Re-classified straight from `decision`, same as `hold` below: an
      // unclear reply or genuine silence can never classify as 'cancel' (see
      // CANCEL_WORDS), so this can't become the silent default the way
      // "safe" hold already can't -- cancel only fires on an explicit,
      // successfully-parsed cancel reply.
      const cancel = wantsToCancel(decision);
      const hold = wantsToHold(decision);

      if (outcome === 'no-reply') {
        await step(`no response on either channel — defaulting to the safe choice`);
      } else if (outcome === 'unclear') {
        await step(`the reply wasn't clear enough to tell — defaulting to the safe choice`);
      }

      if (cancel) {
        await step(`canceled — nothing sent, nothing scheduled`);
      } else if (hold) {
        await step(`sending to the ${slice.awake.toLocaleString()} people who are awake…`);
        await step(`holding ${slice.asleep.toLocaleString()} until 8am their time`);
      } else {
        await step(`sending to all ${slice.total.toLocaleString()} now, per the human`);
      }

      const result = cancel ? { sentNow: 0, scheduled: 0 } : sendNotice(hold, 'human-on-the-phone');

      publish(runId, {
        type: 'applied',
        sentNow: result.sentNow,
        scheduled: result.scheduled,
        held: hold,
        canceled: cancel,
      });

      setLastRunSummary({
        prompt: ctx.prompt,
        decision,
        total: slice.total,
        sentNow: result.sentNow,
        scheduled: result.scheduled,
        quietWindow: slice.quietWindow,
        heldUntilMorning: hold,
        canceled: cancel,
      });

      // Close the loop with the human who actually made the call -- found on
      // a real run: the notice went out correctly, but the person who
      // answered "hold" never heard back at all. The right pane said "Done";
      // their phone stayed silent. Only fires when a human was actually
      // asked (askHumanCalled) -- an autonomous send with nobody in the loop
      // has no one to confirm to.
      if (askHumanCalled) {
        const to = PRESENTER_NUMBER();
        const sentNow = result.sentNow.toLocaleString();
        const scheduled = result.scheduled.toLocaleString();

        let confirmBody: string;
        if (outcome === 'no-reply') {
          confirmBody = `I never heard back, so to be safe I sent to the ${sentNow} who are awake now and held the ${scheduled} who are asleep until 8am their time.`;
        } else if (outcome === 'unclear') {
          confirmBody = `I couldn't tell what you meant, so to be safe I sent to the ${sentNow} who are awake now and held the ${scheduled} who are asleep until 8am their time.`;
        } else if (cancel) {
          confirmBody = `Done — canceled. Nothing was sent.`;
        } else if (hold) {
          confirmBody = `Done — sent to the ${sentNow} who are awake now, holding ${scheduled} until 8am their time.`;
        } else {
          confirmBody = `Done — sent to all ${sentNow} now.`;
        }

        publish(runId, { type: 'message-sent', to, body: confirmBody, kind: 'confirmation' });
        try {
          await sendMessage(to, confirmBody);
        } catch (err) {
          // The notice has already gone out, so say so instead of failing the run.
          await step(`couldn't text the confirmation: ${err instanceof Error ? err.message : err}`);
        }
      }

      // Cleared here, not in askHuman, so the stay-reachable poller can't
      // race this run's own follow-up SMS: askHuman resolving and this tool
      // actually running are separated by a real model round-trip in the
      // full-model tier, and clearing the guard the instant askHuman
      // returned left that whole window open. Found on a real run: the
      // human's reply got answered twice -- once correctly here, once by
      // the stay-reachable poller treating the same already-consumed reply
      // as a fresh post-run question, because the guard had already gone
      // stale before this tool ran.
      setAwaitingDecisionFrom(null);

      return { ...result, canceled: cancel };
    },
  });

  return { checkAudience, askHuman, sendTheNotice };
}
