# 01: Build the Escalation Ladder

| | |
|---|---|
| **Time** | About 20 minutes |
| **You need** | Lesson 00 done. No accounts |
| **File you change** | `starter/src/agent/ask-human.ts` |

## What you'll build

When you need an answer from someone, you text them. If they don't answer, you
call. By the end of this lesson, your agent does the same, with a pretend
phone.

![The agent decides that this one isn't its call to make](../images/01-steps-escalation.png)

The agent already knows when to ask. You'll teach it how to wait, and what to
do when nobody answers.

## Step 1: Wait for a reply

**Change:** `pollForReply()` in `starter/src/agent/ask-human.ts`

A reply can take a second or an hour, and nothing tells your code when it
lands. So you ask "any reply yet?", rest a moment, and ask again until time
runs out. That's called polling.

Find the comment `#region Lesson 01, step 1`. Replace the `TODO` and the
`throw` line below it with a loop that does this:

1. Remember the time you started.
2. Until `timeoutMs` has passed, call `listInboundSince(since, { from })`. It
   gives you a list of replies.
3. If the list has something in it, return the first one.
4. If it's empty, `await sleep(intervalMs)` and go around again.
5. When time runs out, return `null`.

Try it first. Then compare it with this:

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 01, step 1 -->
```ts
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const replies = await listInboundSince(since, { from });
    if (replies.length > 0) return replies[0];
    await sleep(intervalMs);
  }

  return null;
```

</details>

## Step 2: Climb the ladder

**Change:** `askHuman()` in the same file

You have a `human` who can do three things: `human.text(question)`,
`human.call(question)` and `human.waitForReply(timeoutMs)`. The last one uses
the loop you just wrote. It returns what the person said, or `null`.

The question has been texted already, on the first line. Find
`#region Lesson 01, step 2` and replace the `TODO` and the `throw` line with
the rest:

1. Wait `TEXT_WAIT_MS` for a reply. If there is one, return it with
   `via: 'whatsapp'`.
2. If there isn't, call them with the same question.
3. Wait again, this time for `CALL_WAIT_MS`. If there's a reply, return it
   with `via: 'whatsapp-after-call'`.
4. If there's still nothing, return `SAFE_DEFAULT` with `via: 'timeout'`.

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 01, step 2 -->
```ts
  let reply = await human.waitForReply(TEXT_WAIT_MS);
  if (reply) return { decision: reply, via: 'whatsapp' };

  await human.call(question);

  reply = await human.waitForReply(CALL_WAIT_MS);
  if (reply) return { decision: reply, via: 'whatsapp-after-call' };

  return { decision: SAFE_DEFAULT, via: 'timeout' };
```

</details>

## Step 3: Check your code

```bash
npm run check 1
```

```
Lesson 01: Build the Escalation Ladder
  ✓ Step 1: waiting picks up a reply that arrives late
  ✓ Step 1: waiting gives up when time runs out
  ✓ Step 2: a reply to the text means no call
  ✓ Step 2: no reply means a call, then the answer is used
  ✓ Step 2: no answer at all means the safe default

  Lesson 01 works.
```

A `✗` tells you which step to look at again.

## Step 4: See it work

```bash
npm run practice
```

Open `http://localhost:4200` and click **Run**. This time your agent texts,
waits 12 seconds, calls, gets an answer and finishes the job.

Press **Ctrl-C** when it says **Done**.

## What just happened

- **Silence isn't an answer.** Your agent can't tell "still thinking" from
  "never saw it", so it tries another way to reach the person.
- **It has a safe default.** If nobody ever answers, it sends the notice to
  the people who are awake and holds the rest until morning. Waking 4,000
  people can't be undone. Waiting until 8am can.
- **Your code doesn't know the phone is pretend.** You'll swap in a real one
  next, and this file won't change.

## If you're stuck

The finished file is `solution/src/agent/ask-human.ts`.

## Hand it to your coding agent

> Follow 01-build-the-escalation-ladder/README.md. Change only
> starter/src/agent/ask-human.ts, and write it yourself instead of copying
> the answer. Stop when `npm run check 1` passes, then explain the loop to me.

## Next

[02: Send and Receive Real Texts](../02-send-and-receive-real-texts/)
