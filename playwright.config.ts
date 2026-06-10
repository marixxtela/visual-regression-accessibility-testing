import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  outputDir: './reports/playwright-output',
  snapshotDir: './snapshots',
  snapshotPathTemplate: '{snapshotDir}/{testFileDir}/{testFileName}/{arg}-{projectName}{ext}',

  fullyParallel: true,
  forbidOnly: isCI,
  ...(isCI ? { workers: 2 } : {}),
  retries: isCI ? 1 : 0,

  // Single retry on CI hides the legitimate flake but keeps log of it via expect-soft attachments.
  // Adjust per ADR 003 if false positives creep in.
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
    ['./src/reporters/summary-reporter.ts'],
  ],

  expect: {
    timeout: 7_000,
    toHaveScreenshot: {
      maxDiffPixels: 120,
      threshold: 0.15,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },

  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 7_000,
    navigationTimeout: 20_000,
    colorScheme: 'light',
    locale: 'en-US',
    timezoneId: 'UTC',
    contextOptions: {
      // Honor `prefers-reduced-motion: reduce` so animation-driven flake stays out of the diff.
      reducedMotion: 'reduce',
      // Stabilize visual diffs by ignoring HTTPS errors on local fixtures.
      ignoreHTTPSErrors: true,
    },
  },

  projects: [
    // a11y and visual run on desktop-chromium; visual also runs on the rest of the matrix.
    // Keyboard-driven a11y assertions need a desktop keyboard, so we keep them on chromium only.
    {
      name: 'desktop-chromium',
      testMatch: /(visual|a11y)\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: 'desktop-firefox',
      testMatch: /visual\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'desktop-webkit',
      testMatch: /visual\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Safari'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'tablet',
      testMatch: /visual\/.*\.spec\.ts/,
      use: { ...devices['iPad Pro 11'] },
    },
    {
      name: 'mobile',
      testMatch: /visual\/.*\.spec\.ts/,
      use: { ...devices['iPhone 14 Pro'] },
    },
    {
      // Performance is engine-specific. Lock it to Chromium so Lighthouse stays comparable.
      name: 'perf',
      testMatch: /performance\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: {
    command: 'node demo-site/server.js',
    url: BASE_URL,
    reuseExistingServer: !isCI,
    stdout: 'pipe',
    stderr: 'pipe',
    timeout: 30_000,
    cwd: path.resolve(),
  },
});
