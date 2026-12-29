# 02: Send and Receive Real Texts

| | |
|---|---|
| **Time** | About 30 minutes, half of it setting up Twilio |
| **You need** | Lesson 01 done, a phone with WhatsApp, and a free Twilio account |
| **File you change** | `starter/src/twilio/messaging.ts` |

## What you'll build

By the end, your agent texts your real phone. You text back "hold them", and
it finishes the job.

![A text from the agent, and the counter going up while it waits](../images/02-text-waiting.png)

The texts go over WhatsApp, not SMS. In the US, sending SMS from code means
registering with the phone carriers first, which can take days. Twilio's
WhatsApp Sandbox is a shared test number you can use today.

## Step 1: Set up Twilio

This is the only lesson with setup, and you do it once. Keep a note open. You
need five things for step 2.

1. **Make an account.** Sign up at [twilio.com](https://www.twilio.com/try-twilio)
   with the phone you'll use for this course. Copy your **Account SID** from
   the Console home page. It starts with `AC`.
2. **Make an API key.** In the Console, find **API keys & tokens** and create a
   key. Copy its **SID**, which starts with `SK`, and its **Secret**. Twilio
   shows the secret only once.
3. **Join the WhatsApp Sandbox.** In the Console, look for **Send a WhatsApp
   message** or **Try out WhatsApp**. It shows a phone number and a code such
   as `join happy-elephant`. Send that code to that number from WhatsApp on
   your phone. You'll get a reply that says you've joined. This lasts three
   days, then you send the code again.
4. **Find your voice number.** Lesson 03 needs it, and this saves you a trip
   back. In the Console, look for **Try out Voice** and copy the **From**
   number. That's the number Twilio gave your trial account.

Twilio has two versions of its Console, so a name or a menu may differ a little
from what's here.

## Step 2: Fill in your settings

```bash
cp .env.example .env
```

Open the new `.env` file and fill in these five lines. Write phone numbers
with a `+` and the country code, like `+15551234567`.

| Setting | What goes there |
|---|---|
| `TWILIO_ACCOUNT_SID` | Your Account SID |
| `TWILIO_API_KEY_SID` | The API key's SID |
| `TWILIO_API_KEY_SECRET` | The API key's secret |
| `TWILIO_VOICE_NUMBER` | The From number from Try out Voice |
| `PRESENTER_PHONE_NUMBER` | Your own phone |

Git ignores `.env`, so your secrets stay on your computer. Now check the
account before you write any code:

```bash
npm run preflight
```

It should end with `PASS`, and a test message should arrive on your phone. If
it says `FAIL`, see [If Twilio won't send your message](#if-twilio-wont-send-your-message).

## Step 3: Send a text

**Change:** `sendMessage()` in `starter/src/twilio/messaging.ts`

Find `#region Lesson 02, step 3` and replace the `TODO` and the `throw` line:

1. Get Twilio's client with `getTwilioClient()`.
2. Call `client.messages.create()` with `to`, `from` and `body`. The `from`
   number is `WHATSAPP_NUMBER()`. Wrap both numbers in `asWhatsApp()`.
3. Return the message's `sid`, which is its ID.

`asWhatsApp()` puts `whatsapp:` in front of a number. That's how Twilio knows
to send a WhatsApp message and not an SMS.

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 02, step 3 -->
```ts
  const client = getTwilioClient();
  const message = await client.messages.create({
    to: asWhatsApp(to),
    from: asWhatsApp(WHATSAPP_NUMBER()),
    body,
  });
  return message.sid;
```

</details>

## Step 4: Read the replies

**Change:** `listInboundSince()` in the same file

Your loop from lesson 01 calls this one every two seconds. Find
`#region Lesson 02, step 4` and replace the `TODO` and the `throw` line:

1. Get the client again.
2. Call `client.messages.list()`. You want messages **to** the Sandbox number,
   with `dateSentAfter` set to `oneSecondBefore(since)`, and a `limit` of 50.
3. Hand the list to `toInbound(messages, since, opts.from)` and return what it
   gives you. It keeps only the replies from the right person.

<details>
<summary>Show the code</summary>

<!-- answer: Lesson 02, step 4 -->
```ts
  const client = getTwilioClient();
  const messages = await client.messages.list({
    to: asWhatsApp(WHATSAPP_NUMBER()),
    dateSentAfter: oneSecondBefore(since),
    limit: 50,
  });
  return toInbound(messages, since, opts.from);
```

</details>

## Step 5: Check your code

```bash
npm run check 2
```

This doesn't send anything. It looks at what your code asks Twilio to do.

```
Lesson 02: Send and Receive Real Texts
  ✓ Step 3: sendMessage() sends your words over WhatsApp
  ✓ Step 3: sendMessage() returns the message sid
  ✓ Step 4: listInboundSince() asks for messages to the Sandbox number
  ✓ Step 4: listInboundSince() returns the replies, oldest first

  Lesson 02 works.
```

## Step 6: See it work

`npm start` runs your agent for real. Have your phone ready, because you get
20 seconds to answer.

```bash
npm start
```

Open `http://localhost:4200` and click **Run**. When the text arrives, reply
`hold them`. The agent finishes the job and texts you what it did.

Too slow? You'll see "the agent can't call anyone yet". That's lesson 03.
Click **Run** and try again.

The app shows a **NO MODEL KEY** badge. That's expected, and lesson 04 explains
it. Press **Ctrl-C** when you're done.

## What just happened

- **You didn't touch lesson 01's code.** It waits for a reply the same way,
  whether the phone is pretend or real.
- **Your code asks Twilio for new messages.** Many apps have Twilio call them
  instead, with a webhook. That needs a public web address, and your laptop
  doesn't have one.
- **You used an API key, not your account's Auth Token.** The Auth Token opens
  the whole account. You can cancel an API key without breaking anything else.

## If you're stuck

The finished file is `solution/src/twilio/messaging.ts`.

### If Twilio won't send your message

| What you see | What to do |
|---|---|
| `hasn't joined the WhatsApp Sandbox` | Send the `join` code from your phone again. It lasts three days |
| `Missing required env var` | That line in `.env` is empty, or `.env` isn't in the top folder |
| A message about templates or content | Your account can't send its own words. Read on |

Twilio's docs say that
[trial accounts in its new Console](https://www.twilio.com/docs/usage/trials)
can only send ready-made WhatsApp messages, like appointment reminders. The
[WhatsApp Sandbox](https://www.twilio.com/docs/whatsapp/sandbox), which can
send your own words, is in the older Console. If your account has that limit,
you can still finish the course:

1. Write the code in steps 3 and 4, and run `npm run check 2`.
2. In every lesson, use `npm run practice` where it says `npm start`. All of
   your code from lessons 01 and 04 still runs, with the pretend phone.

## Hand it to your coding agent

Steps 1 and 2 are yours. Don't paste secrets into a chat. Then:

> Follow 02-send-and-receive-real-texts/README.md from step 3. Change only
> starter/src/twilio/messaging.ts, and write it yourself instead of
> copying the answer. Leave .env alone. Stop when `npm run check 2` passes.

Do step 6 yourself, since the text goes to your phone.

## Next

[03: Place a Real Call](../03-place-a-real-call/)
