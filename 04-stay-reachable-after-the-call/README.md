# 04: Stay Reachable After the Call

| | |
|---|---|
| **Time** | About 20 minutes |
| **You need** | Lesson 03 done. A model key is optional, at the end |
| **File you change** | `starter/src/reachable.ts` |

## What you'll build

Right now your agent does the job and stops listening. By the end of this
lesson, you can text it afterward and ask why it did what it did.

![After the job is done, a question gets an answer](../images/04-still-listening.png)

## Step 1: Answer each new question

**Change:** `answerNewQuestions()` in `starter/src/reachable.ts`

This checks once for new texts and answers them. Find
`#region Lesson 04, step 1` and replace the `TODO`:

1. Get the new messages with `listInboundSince(since)`. You wrote that one.
2. Go through them. If a message's `dateSent` is later than `newest`, save it
   in `newest`, so the next check starts from there.
3. If `claimQuestion(msg)` is `false`, skip the message with `continue`.
4. Otherwise, get an answer with `await answerFollowUp(msg.body)`, and send it
   to `msg.from` with `sendMessage()`. Call `showQuestion(msg)` before and
   `showAnswer(msg, answer)` after, so both show up in the browser.

`claimQuestion()` is `false` when a message has been answered already, or when
it's the "hold them" that your agent is waiting for. Without it, the agent
would answer the same text twice.

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 04, step 1 -->
```ts
  const messages = await listInboundSince(since);

  for (const msg of messages) {
    if (msg.dateSent > newest) newest = msg.dateSent;
    if (!claimQuestion(msg)) continue;

    showQuestion(msg);
    const answer = await answerFollowUp(msg.body);
    await sendMessage(msg.from, answer);
    showAnswer(msg, answer);
  }
```

</details>

## Step 2: Keep checking

**Change:** `startReachablePoller()` in the same file

The server calls this once, when it starts. Find `#region Lesson 04, step 2`
and replace the `TODO`:

1. Use `setInterval()` to call `answerNewQuestions(since)` every
   `POLL_INTERVAL_MS`.
2. Save what it returns back into `since`.
3. Put a `try` and `catch` around it. If the Wi-Fi drops for a moment, one
   check fails and the next one still runs.

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 04, step 2 -->
```ts
  setInterval(async () => {
    try {
      since = await answerNewQuestions(since);
    } catch (err) {
      // One failed check must not stop the next one.
      console.error('[reachable]', err instanceof Error ? err.message : err);
    }
  }, POLL_INTERVAL_MS);

  console.log('[reachable] listening for texts');
```

</details>

## Step 3: Check your code

```bash
npm run check 4
```

```
Lesson 04: Stay Reachable After the Call
  ✓ Step 1: a new question gets an answer
  ✓ Step 1: the same question is never answered twice
  ✓ Step 1: it moves on to newer messages
  ✓ Step 2: it keeps checking on its own

  Lesson 04 works.
```

## Step 4: See it work

```bash
npm start
```

Open `http://localhost:4200`, click **Run**, and play the whole thing. Ignore
the text, take the call, and text back `hold them`.

When it says **Done**, text it again:

> why did you hold them?

A few seconds later, you get an answer with the real numbers from your run.
Leave it running and ask again in an hour. It still answers.

Now see all of your work in one place:

```bash
npm run check
```

It checks every lesson and should say `4 of 4 lessons done`. Your starter now
does everything the solution does.

## What just happened

- **It's the same idea as lesson 01, used for a different job.** That loop
  waited for one answer and gave up. This one never gives up.
- **The answer comes from what the agent did.** It saved the numbers from your
  run, so it doesn't have to make anything up.

## Side quest: let a model decide

This one is optional. The course is finished without it.

The **NO MODEL KEY** badge has been telling you something. When your agent
decided to ask a human, that was an `if` statement, in
`starter/src/agent/no-model.ts`:

```ts
if (slice.asleep > 0) {
```

With a model key, a model reads the situation and decides for itself to ask.
It can also answer follow-up questions that nobody planned for. The rest of
your code stays the same.

1. Get a key from [console.anthropic.com](https://console.anthropic.com). It
   starts with `sk-ant-`. New accounts may need credit first, and each run
   costs a small amount.
2. Put it in `.env` as `ANTHROPIC_API_KEY`.
3. Run `npm start` again. The badge is gone.

## Side quest: choose who can text it

Also optional. Right now, anyone who has joined your Sandbox can text your
agent and get an answer. With a model key, that costs you money.

Add a list of allowed numbers to `.env`, and skip messages from anyone else in
`answerNewQuestions()`. There's no answer for this one in `solution/`.

## If you're stuck

The finished file is `solution/src/reachable.ts`.

## Hand it to your coding agent

> Follow 04-stay-reachable-after-the-call/README.md. Change only
> starter/src/reachable.ts, and write it yourself
> instead of copying the answer. Leave .env alone. Stop when
> `npm run check 4` passes. Leave the side quests alone.

Do step 4 yourself. It needs your phone.

## You're done

You built an agent that knows when to ask, texts a real person, calls when
nobody answers, and sticks around for questions.

[Where to go next](../README.md#where-to-go-next) covers what a real product
would need.
