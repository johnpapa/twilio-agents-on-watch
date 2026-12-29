import { isDeepStrictEqual } from 'node:util';

/**
 * A tiny checklist printer for the lesson checks. Each lesson-NN.ts runs your
 * code and says what works and what doesn't. You don't need to edit these.
 */
let failures = 0;

export async function check(what: string, test: () => Promise<string | void> | string | void): Promise<void> {
  let problem: string | void;
  try {
    problem = await test();
  } catch (err) {
    problem = err instanceof Error ? err.message : String(err);
  }
  if (problem) {
    failures++;
    console.log(`  ✗ ${what}\n      ${problem}`);
  } else {
    console.log(`  ✓ ${what}`);
  }
}

/** Always call this last: it also stops background loops from keeping the check open. */
export function finish(lesson: string): never {
  if (failures > 0) console.log(`\n  Not yet. Open the lesson's README and look again at the step above that failed.`);
  else console.log(`\n  Lesson ${lesson} works.`);
  process.exit(failures > 0 ? 1 : 0);
}

export function same(got: unknown, want: unknown, what: string): string | void {
  if (!isDeepStrictEqual(got, want)) {
    return `${what} should be ${JSON.stringify(want)}, but it was ${JSON.stringify(got)}.`;
  }
}

/** Fails instead of hanging, for a loop that never ends. */
export function within<T>(ms: number, work: Promise<T>, message: string): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ]);
}
