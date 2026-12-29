# Twilio Agents on Watch

**A free, hands-on course. Build an AI agent that texts a real person when it shouldn't decide alone, and calls when nobody answers.**

![Lessons](https://img.shields.io/badge/lessons-5-8A2BE2) ![Playtime](https://img.shields.io/badge/playtime-about%20100%20min-brightgreen) ![Boss Fight](https://img.shields.io/badge/boss%20fight-a%20real%20phone%20call-orange) ![License](https://img.shields.io/badge/license-MIT-blue)
[![CI](https://github.com/johnpapa/twilio-agents-on-watch/actions/workflows/ci.yml/badge.svg)](https://github.com/johnpapa/twilio-agents-on-watch/actions/workflows/ci.yml)

![An AI agent finds that thousands of the people it is about to text are asleep, stops, and texts a human for a decision](./images/hero-escalation.png)

An agent is told to text 12,400 customers. It works out that thousands of them
are asleep, decides that waking them isn't its call to make, and goes looking
for a person. First it texts. When nobody answers, it calls.

You'll build that. You get one starter project with four gaps in it, and each
lesson fills one. By lesson 03, your own phone rings.

## Start here

You need [Node.js](https://nodejs.org). The current Node 24 works. If you
already have Node, check that `node -v` says 22.22.3 or newer in version 22,
24.15 or newer in version 24, or 26 and up.

```bash
git clone https://github.com/johnpapa/twilio-agents-on-watch
cd twilio-agents-on-watch
npm install
npm run solution
```

Open `http://localhost:4200` and click **Run** to see the finished agent, with
a pretend phone. Then go to [lesson 00](./00-run-the-demo/).

You don't need to know Twilio or AI. It helps if you've written a little
JavaScript.

## The lessons

Do them in order. Each one changes the same project, `starter/`, and ends with
something new that works.

| | Lesson | Time | What you do | What works at the end |
|---|---|---|---|---|
| 🎬 | [00: Run the Demo](./00-run-the-demo/) | 15 min | Run the solution, then the starter | You know the goal, and where the starter gets stuck |
| 🧩 | [01: Build the Escalation Ladder](./01-build-the-escalation-ladder/) | 20 min | Text, wait, call, wait again | The whole escalation, with a pretend phone |
| 💬 | [02: Send and Receive Real Texts](./02-send-and-receive-real-texts/) | 30 min | Set up Twilio, then send and read texts | Your agent texts your phone, and you answer |
| 👑 | [03: Place a Real Call](./03-place-a-real-call/) | 15 min | Write what the voice says, and call | You ignore the text, and your phone rings |
| 📡 | [04: Stay Reachable After the Call](./04-stay-reachable-after-the-call/) | 20 min | Answer texts after the job is done | You ask your agent why, and it tells you |

The times are estimates. Lessons 00 and 01 need no accounts. Lesson 02 needs a
free Twilio account, and it's the only one with setup. A model key is optional,
at the end of lesson 04.

Every lesson has the same parts: the one file you change, numbered steps, a
check to run, what you should see, and a prompt to hand it to a coding agent.

## What's in the repo

| Folder | What it is |
|---|---|
| `starter/` | **Your project.** Every lesson changes this one |
| `solution/` | The finished version. Run it any time, but don't change it |
| `client/` | The browser app both of them use |
| `00-…` to `04-…` | The lessons |
| [`demo/`](./demo/) | The live talk that goes with the course: slides, setup steps and a backup video |

## Commands

Run them all from the top folder.

| Command | What it does |
|---|---|
| `npm run practice` | Runs your starter with a pretend phone. Free, with no accounts |
| `npm start` | Runs your starter for real, with real texts and calls |
| `npm run check 1` | Checks your code for lesson 01. Use 2, 3 or 4 for the others |
| `npm run check` | Checks every lesson and shows how far you've got |
| `npm run solution` | Runs the finished version with a pretend phone |
| `npm run solution:live` | Runs the finished version for real |
| `npm run preflight` | Sends one test message, to see if your Twilio account is ready |

To step through your code in VS Code, open the top folder, set a breakpoint in
`starter/src`, and pick **Starter: practice mode** in the Run and Debug panel.
Start the browser app in a terminal with `npm start --prefix client`.

## Why WhatsApp and not SMS

In the US, sending SMS from code means registering with the phone carriers
first. That takes from minutes to over a week. The Twilio WhatsApp Sandbox
works the same day, and the messages are real.

It has limits. It sends one message every three seconds, and you have to join
again every three days. Twilio's docs also say that
[trial accounts in its new Console](https://www.twilio.com/docs/usage/trials)
can only send ready-made messages. Lesson 02 has a quick test for that, and a
way to finish the course if your account has that limit.

## Where to go next

A real product needs a few things this course leaves out.

**Use it with your coding agent.**
[`solution/src/hooks/ask-human-hook.ts`](./solution/src/hooks/) uses the same
ladder with Claude Code. When your coding agent wants to run something risky,
it texts you, calls if you don't answer, and uses your reply as the decision.

**Get your own number.** The Sandbox is only for testing. A real product needs
its own WhatsApp Business number, or an SMS number that's registered with the
US carriers (A2P 10DLC). Without that registration, carriers block your SMS
messages.

If you register a WhatsApp Business number, two things can cost you time:

- **Do the whole sign-up in one browser session, and pick your existing
  Business Portfolio each time you retry.** Starting fresh each time can give
  you "incorrect code entered", even when the code is right.
- **A new number can say `Sender or Account is Locked` (error 63051) while its
  status says Online.** Meta is probably still checking your business. That
  can take up to 48 hours, so wait before you register again.

**Let Twilio call you.** Your agent asks Twilio for new messages every few
seconds. That's fine for one person. With real traffic, use a webhook, so
Twilio tells your app when a message lands, and keep track of answered messages
in a database.

**Add the safety parts.** This app keeps no record of who decided what. It has
no spending limit, doesn't limit who can text it, and doesn't check that
someone agreed to be called or what time it is where they live. A real product
needs all of those.

## How it was checked against Twilio's docs

The Twilio code was checked against
[Twilio's own Skills](https://github.com/twilio/ai), which are public guides
written for coding agents. They confirmed the API key setup and the shape of
the call. They also pointed out the calling hours and consent rules in lesson
03. You can use them with your own coding agent, or connect it to
[Twilio's docs over MCP](https://www.twilio.com/docs/ai/mcp).

## Changing the course

Read [AGENTS.md](./AGENTS.md) first. Make changes in `solution/`, then run
`npm run sync-starter` and `npm test`.

## License

MIT. Build something with it, break something with it, fork it and make it
weirder.
