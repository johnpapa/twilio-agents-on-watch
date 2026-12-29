# The live demo

This is the talk that goes with the course: a five-minute live demo called
"Nobody's Watching the Agent". It runs the finished app in
[`solution/`](../solution/), so there's no second copy of the code here.

You don't need this folder to take the course. Use it to see the whole thing
presented, or to give the talk yourself.

## Run it

From the root of the repo:

```bash
npm install
npm run solution
```

Open `localhost:4200` and select **Run**. This needs no accounts and
sends nothing real: the phone is a pretend one.

To send a real text and place a real call, follow [SETUP.md](./SETUP.md).

## What's here

| File | What it is |
|---|---|
| [`SETUP.md`](./SETUP.md) | Everything to do before a live run |
| [`slides/nobodys-watching-the-agent.pptx`](./slides/nobodys-watching-the-agent.pptx) | The deck, with speaker notes and timings on every slide |
| [`slides/backup-demo.mp4`](./slides/backup-demo.mp4) | A recorded practice run, in case the live one fails |
| `slides/build.js`, `slides/transitions.py` | The scripts that build the deck |

## Run of show

The talk takes about five minutes. The exact words are in the speaker notes.

| Time | Slides | What happens |
|---|---|---|
| 0:00 | 1 | The hook |
| 0:20 | 2–3 | The problem: agents do more, and people are no easier to reach |
| 0:36 | 4–6 | The agent texts, waits, then calls |
| 1:28 | 7 | The live demo, in the browser |
| 3:03 | 8–9 | The code behind it |
| 3:39 | 10–11 | Where else you can use it |
| 4:07 | 12–14 | What Twilio's AI tooling caught |
| 4:47 | 15–17 | The close |
| Q&A | 18–21 | Backup slides, only if someone asks |

Short on time? Skip slides 10 and 11.

Present in PowerPoint. The slides use its Morph transition, which other apps
may show as a plain fade.

## Change the deck

The deck is generated, so edit `slides/build.js` and rebuild it. A rebuild
overwrites any change made in PowerPoint. You need Node and Python 3.

```bash
cd demo/slides
npm install
npm run build
```

If you add, remove or reorder slides, update the slide numbers in
`transitions.py` too.

To invite the room to text your agent, fill in `SANDBOX_NUMBER` and
`SANDBOX_JOIN_CODE` at the top of `build.js` before you build. The closing
slide then gets a QR code. Keep your own values out of any commit.

## Record the backup video again

```bash
cd client
npx playwright test --config=playwright.record.config.ts
```

The comments in `client/playwright.record.config.ts` show how to trim the
recording and save it as an MP4.
