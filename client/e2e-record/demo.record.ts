import { test, expect } from '@playwright/test';

/**
 * Drives the demo at presentation pace and records it.
 *
 * Deliberately slower than the assertion suite: the prompt is typed
 * character by character and each moment is allowed to land, because this
 * footage stands in for a live run if something breaks on the day. Waiting
 * on the real UI state (not fixed sleeps) keeps it honest -- if a step never
 * arrives, the recording fails rather than quietly capturing a broken run.
 */
const PROMPT = 'Send the outage notice to everyone affected by the incident.';

test('record the full escalation at presentation pace', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText("Nobody's Watching the Agent");

  // Hold on the idle state so the opening frame reads on playback.
  await page.waitForTimeout(2000);

  const input = page.locator('.prompt-input');
  await input.click();
  await input.fill('');
  await input.pressSequentially(PROMPT, { delay: 40 });
  await page.waitForTimeout(1200);

  await page.locator('.run-button').click();
  await expect(page.locator('.run-button')).toBeDisabled();

  // Thousands of the people it is about to text are asleep, so it stops.
  await expect(page.locator('.step.step-escalation').first()).toContainText('judgement call', {
    timeout: 20_000,
  });

  // Texts, then waits. The ticker is the "nobody is answering" moment.
  await expect(page.locator('.msg-agent .bubble').first()).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('.waiting')).toBeVisible({ timeout: 8_000 });

  // Gives up on the text and reaches for the phone.
  await expect(page.locator('.sys-escalation')).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.sys-call')).toBeVisible({ timeout: 15_000 });

  // The human answers, the agent adapts and finishes the job.
  await expect(page.locator('.msg-you .bubble').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.badge-done')).toBeVisible({ timeout: 15_000 });

  // The closing moment: it is still listening after the call ended.
  await expect(page.locator('.msg-you .bubble').nth(1)).toBeVisible({ timeout: 15_000 });
  // Agent bubble 1 is the confirmation text; the answer is bubble 2.
  await expect(page.locator('.msg-agent .bubble').nth(2)).toBeVisible({ timeout: 10_000 });

  // Hold the final frame so the recording does not cut the moment it lands.
  await page.waitForTimeout(4000);
});
