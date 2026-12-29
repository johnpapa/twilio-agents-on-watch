// Shared by the tools: where the projects are, and how to read a lesson's
// "#region Lesson NN, step N: ..." blocks.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const lessons = [
  { id: '01', title: 'Build the Escalation Ladder' },
  { id: '02', title: 'Send and Receive Real Texts' },
  { id: '03', title: 'Place a Real Call' },
  { id: '04', title: 'Stay Reachable After the Call' },
];

const REGION = /^([ \t]*\/\/ #region (Lesson (\d\d), step \d+: [^\r\n]*)\r?\n)([\s\S]*?)(^[ \t]*\/\/ #endregion)/gm;

/** Every lesson block in a file: { label, lesson, body }. */
export function regions(text) {
  return [...text.matchAll(REGION)].map((m) => ({ label: m[2], lesson: m[3], body: m[4] }));
}

/** The file with each lesson block's body replaced by whatever `body(region)` returns. */
export function withRegions(text, body) {
  return text.replace(
    REGION,
    (_all, open, label, lesson, current, close) => open + body({ label, lesson, body: current }) + close,
  );
}
