# Set this up before the demo

Run every command from the root of this repo.

Two lists. **You** have to do the first one — it involves a phone, a browser,
and a credit-card-free Twilio signup, and no agent can do it for you. An
**agent** can do everything in the second one.

Total time from cold: **about 25 minutes**, and most of the variance is how
quickly the two signups go. The parts that are actually slow are creating a
Twilio account and creating an Anthropic account — neither is hard, and
neither is something this repo can speed up.

---

## Part 1 — Only you can do these (about 20 minutes)

Work top to bottom. Keep a scratch file open; you'll paste **six** values
into `.env` at the end.

### 1. Node

```bash
node -v
```

Needs to be **22.22.3+, 24.15.0+, or 26+**. If it isn't, install **Node 24**
(the current long-term support release) and check again. `npm install` now
stops immediately on an unsupported version rather than letting you find out
four minutes later, so if the install runs, your Node is fine.

### 2. A Twilio account

1. Sign up at [twilio.com/try-twilio](https://www.twilio.com/try-twilio). Free
   trial, no card needed.
2. Verify your own mobile number when it asks — that's the phone this demo
   will text and call.
3. From the Console home page, copy your **Account SID** (starts with `AC`).

### 3. An API Key and Secret — not the auth token

Console → **Account** → **API keys & tokens** → **Create API key**.

- Name it anything (`demo` is fine), region **US1**, type **Standard**.
- Copy the **SID** (starts with `SK`) and the **Secret** *now* — the secret is
  shown once and never again.

> Why not the auth token sitting right there on the dashboard? It's a root
> credential for the entire account. An API key can be scoped and revoked on
> its own. Twilio's own guidance calls auth tokens in production code the most
> common credential leak — and someone in the room may well ask you about it.

### 4. A voice-capable phone number

Console → **Phone Numbers** → **Manage** → **Active numbers**.

A trial account is given one free. If the list is empty, go to **Buy a number**,
tick **Voice**, and take one — trial credit covers it, nothing to pay.

Copy it in the `+15551234567` format.

> **Trial accounts can only call numbers you've verified.** The mobile you
> verified during signup in step 2 is already good, so as long as
> `PRESENTER_PHONE_NUMBER` is that same phone, you're fine. If you want it to
> call a different one, add it under **Phone Numbers → Verified Caller IDs**
> first — otherwise the call fails and the WhatsApp side will have worked
> perfectly, which makes it look like a voice bug rather than a trial rule.

### 5. Join the WhatsApp Sandbox — from the phone you'll demo with

Console → **Messaging** → **Try it out** → **Send a WhatsApp message**.

It shows a sandbox number and a join code like `join amber-tiger`.
**From your own phone, in WhatsApp**, send exactly that phrase to that number.
You'll get a confirmation reply.

> **This is the one step that silently expires.** The join lapses after 72
> hours of quiet, and when it does, messages just never arrive — no error.
> Redo it the morning of the demo. `npm run preflight` (below) tells you.
> The agent can only send its own words for 24 hours after your phone last
> texted that number, and rejoining restarts that clock too.

> **Use Twilio's older (legacy) Console for this step.** Twilio's docs say the
> [Sandbox](https://www.twilio.com/docs/whatsapp/sandbox) isn't in the new one,
> where [trial accounts](https://www.twilio.com/docs/usage/tutorials/how-to-use-your-free-trial-account)
> can only send ready-made messages. If preflight fails with an error about
> templates or content, your account has that limit.

### 6. An Anthropic API key

From [console.anthropic.com](https://console.anthropic.com) → API keys.
Starts with `sk-ant-`.

> **A brand-new account starts at a zero balance, and the first call fails
> until you add credit.** The error talks about your credit balance rather
> than your code, which is easy to misread as a bug in the demo. Add a small
> amount once and it's a fraction of a cent per run after that.

This is the credential that makes it an agent rather than a script: the model
is what decides to stop and ask a human, and it's what writes the answer when
someone texts a follow-up question you didn't rehearse. `npm run solution`
doesn't need it — only the live run does.

---

## Part 2 — Hand this to an agent

Open this repo in Claude Code (or Cursor, or Copilot) and paste:

> I'm about to run this demo live. Read demo/SETUP.md and AGENTS.md, then get this
> repo ready: install dependencies, create .env from .env.example, and tell me
> exactly which values are still missing. Then run the practice-mode demo end
> to end and confirm every step works. Don't ask me to do anything you can do
> yourself, and don't put real credentials in any file except .env.

That should leave you with only the copy-paste of your own secrets to do.

### What the agent is doing, if you'd rather do it yourself

```bash
npm install                 # installs everything the demo needs
cp .env.example .env        # then fill in the values from Part 1
```

`.env` wants exactly these:

| Key | From |
|---|---|
| `TWILIO_ACCOUNT_SID` | step 2 — starts `AC` |
| `TWILIO_API_KEY_SID` | step 3 — starts `SK` |
| `TWILIO_API_KEY_SECRET` | step 3 — shown once |
| `TWILIO_VOICE_NUMBER` | step 4 — `+1…` |
| `PRESENTER_PHONE_NUMBER` | your own mobile, `+1…` |
| `ANTHROPIC_API_KEY` | step 6 — starts `sk-ant-` |
| `TWILIO_WHATSAPP_NUMBER` | leave blank unless your Console shows a non-standard sandbox number |

`.env` is gitignored. Never commit it.

---

## Part 3 — Prove it works

```bash
npm run solution     # no credentials needed; the phone is a pretend one
```

Opens `localhost:4200`. Hit **Run**. You should see the agent work out that
thousands of the people it's about to text are asleep right now, text your
phone to ask what to do, wait, escalate to a call, and act on your answer.
Nothing real is sent.

```bash
npm run preflight    # sends ONE real WhatsApp message to your phone
```

This is the one that matters. It checks your credentials are right *and* that
the sandbox join is still alive. Run it the day before, the night before, and
half an hour before you present.

If it fails with **error 63015**, your sandbox join lapsed — redo step 5.

```bash
npm run solution:live   # the real thing
```

Then, before you go anywhere near a stage:

- [ ] Ringer **on**, volume up, Do Not Disturb **off**
- [ ] One full live run, phone in hand, start to finish
- [ ] `demo/slides/backup-demo.mp4` open in a tab, in case the wifi has other plans
