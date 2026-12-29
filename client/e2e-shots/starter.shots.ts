import { test, expect } from '@playwright/test';
import { join } from 'node:path';

/** The untouched starter: it texts a human, then has no idea what to do next. */
test('capture the starter getting stuck', async ({ page }) => {
  await page.goto('/');
  await page.locator('.run-button').click();
  await expect(page.locator('.error-banner')).toContainText('lesson 01', { timeout: 20_000 });
  await page.waitForTimeout(600);
  await page.locator('.app').screenshot({ path: join(__dirname, '..', '..', 'images', '00-starter-stuck.png') });
});
