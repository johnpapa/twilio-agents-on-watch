/** Practice mode: a pretend phone, no model, no accounts, nothing to pay for. */
export const PRACTICE = process.env.MOCK === '1';

const BEAT_MS = Number(process.env.PRACTICE_BEAT_MS ?? 600);

/**
 * A short pause between on-screen steps. Practice mode has no network to slow
 * it down, so without this every step lands at once and nobody can read them.
 */
export function beat(): Promise<void> {
  return PRACTICE ? new Promise((resolve) => setTimeout(resolve, BEAT_MS)) : Promise.resolve();
}
