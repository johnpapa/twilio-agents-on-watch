# 00: Run the Demo

| | |
|---|---|
| **Time** | About 15 minutes, mostly waiting for the install |
| **You need** | Node.js. No Twilio account and no model key |
| **File you change** | None |

## What you'll do

You'll run the finished agent first, so you know where you're headed. Then
you'll run your own copy, the starter, and see where it gets stuck.

![The agent stops and asks a human before it texts thousands of sleeping people](../images/hero-escalation.png)

An AI agent is told to text an outage notice to 12,400 customers. It works out
that about a third of them are asleep right now. Texting them would wake them
up, so it asks a person first. It sends a text. Nobody answers, so it calls.

## Step 1: Get the code

Check your Node version first with `node -v`. You need 22.22.3 or newer in
version 22, 24.15 or newer in version 24, or any version from 26 up.

```bash
git clone https://github.com/johnpapa/twilio-agents-on-watch
cd twilio-agents-on-watch
npm install
```

The install takes a few minutes. You only do it once. Run every command in
this course from this folder.

There are three folders of code:

| Folder | What it is |
|---|---|
| `starter/` | **Yours.** Every lesson changes this one project |
| `solution/` | The finished version. Run it or peek at it, but don't change it |
| `client/` | The browser app. Both projects use it, and you never change it |

## Step 2: Run the solution

```bash
npm run solution
```

Wait for the browser app to build. The first time can take 45 seconds. Then
open `http://localhost:4200` and click **Run**.

This is practice mode. The agent is real, and the phone is a pretend one.

Watch both sides. The phone is on the left, and what the agent is doing is on
the right:

1. The agent finds out who is asleep and asks a human by text.
2. The counter goes up. Nobody answers.
3. It gives up on the text and calls.
4. The human says "hold them". The agent texts the people who are awake and
   holds the rest until morning.
5. A few seconds later, the human asks a question, and the agent answers.

![A finished run](../images/00-complete.png)

Press **Ctrl-C** in the terminal when you're done.

## Step 3: Run the starter

```bash
npm run practice
```

Reload `http://localhost:4200` and click **Run** again.

![The starter texts a human, then stops with an error](../images/00-starter-stuck.png)

It asks a human, then stops. It has no idea how to wait for an answer. You'll
fix that next.

Press **Ctrl-C** to stop it.

## What just happened

- The agent worked out who was asleep from your computer's clock, using a real
  database with 12,400 made-up customers. Run it at another time and the
  numbers change a little.
- No text left your computer. In practice mode the phone is pretend, and the
  outage notice itself is never really sent, in any mode.
- The starter is the solution with four gaps in it. Each lesson fills one.

## If you're stuck

| What you see | What to do |
|---|---|
| `Unsupported engine` during the install | Your Node version is too old. Install the current Node 24 |
| `Port 4000 is already in use` | Another copy is still running. Press Ctrl-C in that terminal |
| The page won't load | Give the first build a minute, then reload |

## Hand it to your coding agent

> Follow 00-run-the-demo/README.md. Install, then start the solution and tell
> me when the page is ready.

You should watch the run yourself.

## Next

[01: Build the Escalation Ladder](../01-build-the-escalation-ladder/)
