import { defineConfig, devices } from '@playwright/test';
import { findInstalledChromium } from './find-installed-chromium.js';

/**
 * Records a backup video of the demo running in practice mode.
 *
 * This is insurance, not a deliverable: if the wifi dies or the Sandbox join
 * has lapsed thirty seconds before you go on, you play this instead of
 * apologising. It captures the browser only -- the phone ringing is the beat
 * this cannot record, so a real screen recording with the handset in frame is
 * still the better backup. See demo/README.md.
 *
 * Separate from playwright.config.ts on purpose: CI should keep running the
 * fast assertion suite, not a two-minute video capture.
 *
 * Playwright starts the recording the instant the browser context is
 * created -- before the test body's page.goto() runs and before the app
 * finishes its first paint. On this app that lead-in is consistently
 * ~13s of a blank white frame (confirmed on two separate recordings, not
 * a one-off). Always trim it after recording:
 *
 *   ffmpeg -ss 13 -i recordings/.../video.webm -c:v libx264 -pix_fmt yuv420p \
 *     -movflags +faststart ../demo/slides/backup-demo.mp4
 *
 * Sanity-check the trim point on a fresh recording rather than trusting
 * 13s blindly -- sample frame brightness every second or two and cut just
 * after it drops from white to the app's dark background.
 */
export default defineConfig({
  testDir: './e2e-record',
  testMatch: '**/*.record.ts',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  timeout: 240_000,
  outputDir: './recordings',
  use: {
    baseURL: 'http://localhost:4202',
    viewport: { width: 1600, height: 900 },
    video: { mode: 'on', size: { width: 1600, height: 900 } },
    launchOptions: {
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_PATH || findInstalledChromium() || undefined,
    },
  },
  // The viewport has to be set AFTER the devices spread -- Desktop Chrome
  // carries its own 1280x720 and would otherwise letterbox the recording.
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'npm run practice',
      cwd: '../solution',
      port: 4000,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'npx ng serve --proxy-config proxy.conf.json --port 4202',
      port: 4202,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
