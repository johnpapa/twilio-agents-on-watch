# For agents working on this repo

This is a beginner course. A person follows it by hand, or gives you one lesson
at a time. `README.md` describes the folders and commands.

## If you're doing a lesson for someone

- Change only the file that the lesson names, inside `starter/`, between the
  `#region Lesson` and `#endregion` comments.
- Never change `solution/` or `client/`.
- Write the code yourself. The lesson and `solution/` both hold the answer, and
  copying it skips the point.
- Stop when `npm run check N` passes for that lesson. Don't go on to the next.
- Twilio sign-up, joining the Sandbox, `.env` and anything on a real phone
  belong to the person. Never write a credential anywhere but `.env`, repeat
  one in chat, or commit one.
- `npm start` sends real texts and places real calls. Ask before you run it.

## If you're editing the course

### Keep the parts in step

`solution/` is the source. After you change it:

1. Run `npm run sync-starter`. It copies everything to `starter/` except the
   inside of the `#region Lesson` blocks, where the starter keeps its TODOs. It
   also fills in the answers in the lesson READMEs. It never deletes a file: if
   `starter/` has one that `solution/` doesn't, it tells you.
2. Run `npm test`. It fails if the starter or a lesson's answer has drifted. It
   also takes the whole course on a copy of the starter. Each lesson's check
   has to fail before the lesson is done, and pass after. Then it tries common
   wrong answers, which must fail, and right answers written another way, which
   must pass. Add a case to `tools/test-checks.mjs` when you change a check.
3. Read the lesson that teaches what you changed. The tests can't tell if the
   words are still right.

To add a gap, put a `// #region Lesson NN, step N: ...` block in `solution/`,
the same block with a TODO in `starter/`, a check in `solution/checks/`, and an
`<!-- answer: Lesson NN, step N -->` comment above a `ts` code block in the
lesson.

A new file that learners don't need goes on the `SOLUTION_ONLY` list in
`tools/sync-starter.mjs`.

### Lessons

- Every lesson has the same parts, in the same order. Copy an existing one.
- Each code step starts with **Change:** and names the function and the file.
  Never send learners into a finished file without saying it's only to read.
- Every lesson changes one file, and ends with something new that works.
- Every lesson title needs a verb. Aim for 20 minutes of active work or less.
- Use short, plain words. Explain why, not only what.

## How the app is put together

- **`src/phone.ts` decides whether the phone is real.** Everything else imports
  from it, so practice mode runs the same code as a real run. Don't add
  practice-only behavior anywhere else, apart from the pauses in
  `src/practice/pace.ts`.
- **The database is filled again on every run**, not only when the server
  starts. Otherwise a second run finds everyone already notified.
- **Texts go over the WhatsApp Sandbox**, not SMS. SMS needs carrier
  registration, which can take days. If you add SMS, add it beside WhatsApp.
- **The call is an ordinary phone call.** WhatsApp calling needs a verified
  business sender and permission from each person, and can't reach a normal
  phone number. Don't move the call to WhatsApp.
- **No webhooks.** The app asks Twilio for new messages, so it runs on a laptop
  with no public address.
- **The phone app is called "The Lost Boys" on purpose.** Leave it.
- **The client keeps `app.ts`, `app.html` and `app.css` apart**, with standalone
  components and no NgModules.

## Versions

- The client and the servers use different TypeScript versions, because Angular
  supports only certain ones. That's why `client/` isn't an npm workspace: npm
  10 crashes when all three share one install.
- Angular needs Node `^22.22.3 || ^24.15.0 || >=26.0.0`.
- Treat a new major version of anything as its own change.

## Tests

| Command | What it covers |
|---|---|
| `npm run typecheck` | The starter and the solution |
| `npm test` | Decision logic, whole runs with a stand-in for Twilio, the hook, the sync, and every lesson's check |
| `npm run build` | The browser app |
| `npm run e2e` | The solution in a real browser, in practice mode |

Nothing here can test a real text or call. Someone has to do lessons 02 to 04
with a phone.

The lesson pictures come from the app. Retake them from `client/` when the
screen changes:

```bash
npx playwright test --config=playwright.shots.config.ts
SHOTS=starter npx playwright test --config=playwright.shots.config.ts
```

## Git workflow

- Never commit to `main`. Use a branch and a pull request, even for a small fix.
- Every change starts with an issue, and its pull request links to it.
- Don't merge while a check is failing or still running.
- Squash when you merge, then delete the branch.
