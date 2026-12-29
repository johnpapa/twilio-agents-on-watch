# 03: Place a Real Call

| | |
|---|---|
| **Time** | About 15 minutes |
| **You need** | Lesson 02 done. Nothing new to set up |
| **File you change** | `starter/src/twilio/voice.ts` |

## What you'll build

This is the boss level. You ignore the text, and your phone rings. A voice
reads you a question that your code wrote.

![The text goes unanswered, so the agent calls](../images/03-calling.png)

Your texts go over WhatsApp, on the internet. This call goes over the phone
network. If one can't reach you, the other might.

## Step 1: Write what the voice says

**Change:** `placeEscalationCall()` in `starter/src/twilio/voice.ts`

You tell Twilio what to do on a call with TwiML, which is a bit of XML. For
this call you need two tags: `<Response>` around everything, and `<Say>` around
the words to speak.

Find `#region Lesson 03, step 1`. Replace the `TODO` and the empty `twiml`
with a `<Response>` that says who is calling, asks the question, and tells the
person to answer by text. For the question, use `${spoken}`. It's the question,
cleaned up so that it's safe to put in XML and easy to say out loud. To pick the
voice, add `voice="${VOICE}"` to each `<Say>`.

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 03, step 1 -->
```ts
  // The half-second gap is an inline <break>, not a <Pause>: <Pause> only
  // takes whole seconds, and the call already has enough natural delay.
  const twiml = `
<Response>
  <Say voice="${VOICE}">Hi, this is the agent that just texted you. I didn't hear back, so I'm calling instead.<break time="500ms"/>${spoken}</Say>
  <Say voice="${VOICE}">Please reply by text with your decision. I'm listening.</Say>
</Response>`.trim();
```

</details>

Change the words if you like. It's your agent. Write "and" instead of `&`, which
means something else in XML.

## Step 2: Place the call

**Change:** the same function, a few lines down

Find `#region Lesson 03, step 2` and replace the `TODO` and the `throw` line:

1. Get Twilio's client with `getTwilioClient()`.
2. Call `client.calls.create()` with `to`, `from` and `twiml`. The `from`
   number is `TWILIO_NUMBER()`. There's no `whatsapp:` here, because this is an
   ordinary phone call.
3. Return the call's `sid`.

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 03, step 2 -->
```ts
  const client = getTwilioClient();
  const call = await client.calls.create({
    to,
    from: TWILIO_NUMBER(),
    twiml,
  });
  return call.sid;
```

</details>

## Step 3: Check your code

```bash
npm run check 3
```

No phone rings yet. This looks at what your code asks Twilio to do.

```
Lesson 03: Place a Real Call
  ✓ Step 1: the voice says the question
  ✓ Step 1: a question with symbols in it is safe to say
  ✓ Step 2: the call goes from your Twilio number to your phone
  ✓ Step 2: placeEscalationCall() returns the call sid

  Lesson 03 works.
```

## Step 4: See it work

```bash
npm start
```

Open `http://localhost:4200` and click **Run**. When the text arrives, **don't
answer it**. After 20 seconds, your phone rings. A trial account plays a short
Twilio message first, then your words.

After the call, text back `hold them`. You have 90 seconds. The agent finishes
the job.

Press **Ctrl-C** when it says **Done**.

## What just happened

- **The whole call is one request.** You sent the words along with it, so
  there's no web page to host.
- **You answered a call with a text.** The agent was still checking for texts,
  using your loop from lesson 01.
- **You can call yourself any time, but not other people.** Twilio's guidance
  is to call only between 8am and 9pm where the other person lives, and only
  people who agreed to it. This app doesn't check either one. A real product
  has to.

## If you're stuck

The finished file is `solution/src/twilio/voice.ts`.

| What you see | What to do |
|---|---|
| An error about an unverified number, or a `from` number that isn't assigned | A trial account can only call from the number on the **Try out Voice** page, to the phone you signed up with. Check both in `.env` |
| `Missing required env var TWILIO_VOICE_NUMBER` | Go back to lesson 02, step 1 |
| You changed the voice and it sounds the same | Twilio doesn't complain about a voice name it doesn't know. Check it against [Twilio's list](https://www.twilio.com/docs/voice/twiml/say/text-speech) |

## Hand it to your coding agent

> Follow 03-place-a-real-call/README.md. Change only
> starter/src/twilio/voice.ts, and write it yourself
> instead of copying the answer. Leave .env alone. Stop when
> `npm run check 3` passes.

Do step 4 yourself. Your phone rings, and that's the best part.

## Next

[04: Stay Reachable After the Call](../04-stay-reachable-after-the-call/)
