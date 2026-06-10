import type { Page, Locator, TestInfo } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { freezeAnimations, settle } from './wait.js';

// Manual pixelmatch path. Used when we need finer control than Playwright's
// `toHaveScreenshot` gives, for example custom diff regions or non-spec
// baselines stored under snapshots/manual/.

export interface CompareOptions {
  baselineDir?: string;
  diffDir?: string;
  threshold?: number;
  maxDiffPixels?: number;
  maxDiffRatio?: number;
  // If true and the baseline does not exist, write it and pass.
  // Should never be true in CI; the script guards against this.
  acceptIfMissing?: boolean;
}

export interface CompareResult {
  diffPixels: number;
  total: number;
  ratio: number;
  baselineExists: boolean;
  baselinePath: string;
  diffPath: string | null;
}

type Defaults = Required<Omit<CompareOptions, 'maxDiffRatio'>>;

const DEFAULTS: Defaults = {
  baselineDir: 'snapshots/manual',
  diffDir: 'reports/visual-diff',
  threshold: 0.1,
  maxDiffPixels: 120,
  acceptIfMissing: !process.env.CI,
};

async function readPng(filePath: string): Promise<PNG> {
  const buf = await fs.readFile(filePath);
  return PNG.sync.read(buf);
}

async function writePng(filePath: string, png: PNG): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, PNG.sync.write(png));
}

export async function compareWithBaseline(
  target: Page | Locator,
  name: string,
  testInfo: TestInfo,
  options: CompareOptions = {},
): Promise<CompareResult> {
  const opts = { ...DEFAULTS, ...options };
  const baselinePath = path.resolve(opts.baselineDir, `${name}.png`);
  const diffPath = path.resolve(opts.diffDir, `${name}-diff.png`);

  const isPage = 'context' in target;
  const screenshot = isPage
    ? await (target as Page).screenshot({ animations: 'disabled', caret: 'hide', fullPage: true })
    : await (target as Locator).screenshot({ animations: 'disabled', caret: 'hide' });

  let baselineExists = true;
  try {
    await fs.access(baselinePath);
  } catch {
    baselineExists = false;
  }

  if (!baselineExists) {
    if (!opts.acceptIfMissing) {
      throw new Error(
        `Missing baseline ${baselinePath}. Run locally to seed it, do not commit auto-seeded baselines from CI.`,
      );
    }
    await fs.mkdir(path.dirname(baselinePath), { recursive: true });
    await fs.writeFile(baselinePath, screenshot);
    await testInfo.attach(`${name}-baseline-seeded.png`, {
      body: screenshot,
      contentType: 'image/png',
    });
    return {
      diffPixels: 0,
      total: 0,
      ratio: 0,
      baselineExists: false,
      baselinePath,
      diffPath: null,
    };
  }

  const baseline = await readPng(baselinePath);
  const current = PNG.sync.read(screenshot);

  if (baseline.width !== current.width || baseline.height !== current.height) {
    await writePng(diffPath, current);
    throw new Error(
      `Size mismatch on ${name}: baseline ${baseline.width}x${baseline.height} vs current ${current.width}x${current.height}.`,
    );
  }

  const { width, height } = baseline;
  const diff = new PNG({ width, height });
  const diffPixels = pixelmatch(baseline.data, current.data, diff.data, width, height, {
    threshold: opts.threshold,
    includeAA: false,
  });
  const total = width * height;
  const ratio = total === 0 ? 0 : diffPixels / total;

  let writtenDiff: string | null = null;
  if (diffPixels > 0) {
    await writePng(diffPath, diff);
    writtenDiff = diffPath;
    await testInfo.attach(`${name}-diff.png`, {
      body: PNG.sync.write(diff),
      contentType: 'image/png',
    });
    await testInfo.attach(`${name}-current.png`, { body: screenshot, contentType: 'image/png' });
  }

  const overPixels = diffPixels > opts.maxDiffPixels;
  const overRatio = typeof opts.maxDiffRatio === 'number' && ratio > opts.maxDiffRatio;
  if (overPixels || overRatio) {
    throw new Error(
      `${name}: ${diffPixels}px (${(ratio * 100).toFixed(4)}%) over threshold (` +
        `pixels ${opts.maxDiffPixels}, ratio ${opts.maxDiffRatio ?? 'n/a'}).`,
    );
  }

  return { diffPixels, total, ratio, baselineExists: true, baselinePath, diffPath: writtenDiff };
}

// Convenience wrapper around `expect(page).toHaveScreenshot(...)`-style usage.
// Forces a stable visual state (frozen animations, settled layout) before
// taking the screenshot. Use this instead of bare `page.screenshot()` in tests.
export async function stableScreenshot(page: Page, locator?: Locator) {
  await settle(page);
  await freezeAnimations(page);
  // One more frame after freezing so any pending transition snaps into place.
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
  return locator ? locator.screenshot() : page.screenshot({ fullPage: true });
}
