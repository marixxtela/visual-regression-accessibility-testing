// Lightweight wrapper for triggering a Lighthouse run from within a Playwright spec.
// Use case: spot-check perf on a single URL inside the same test session, without
// invoking the full lhci pipeline. The lhci pipeline remains the canonical gate.

import { spawn } from 'node:child_process';

export interface LighthouseAssertion {
  category: 'performance' | 'accessibility' | 'best-practices' | 'seo';
  minScore: number;
}

export interface RunLighthouseOptions {
  url: string;
  outputDir?: string;
  chromeFlags?: string[];
  preset?: 'desktop' | 'mobile';
  timeoutMs?: number;
}

export interface LighthouseSummary {
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
  metrics: {
    firstContentfulPaint: number;
    largestContentfulPaint: number;
    cumulativeLayoutShift: number;
    totalBlockingTime: number;
    speedIndex: number;
  };
}

interface LhrCategory {
  score: number | null;
}

interface LhrAudit {
  numericValue?: number;
  score?: number | null;
}

interface Lhr {
  categories: Record<string, LhrCategory>;
  audits: Record<string, LhrAudit>;
}

// Exec lhci collect for a single URL, then parse the produced LHR.
// Kept dependency-free so unit tests don't drag in the full lighthouse binary.
export async function runLighthouse(options: RunLighthouseOptions): Promise<LighthouseSummary> {
  const timeout = options.timeoutMs ?? 120_000;
  const args = [
    'lhci',
    'collect',
    `--url=${options.url}`,
    '--numberOfRuns=1',
    `--settings.preset=${options.preset ?? 'desktop'}`,
  ];
  if (options.chromeFlags?.length) {
    args.push(`--settings.chromeFlags=${options.chromeFlags.join(' ')}`);
  }

  const lhr = await new Promise<Lhr>((resolve, reject) => {
    const child = spawn('npx', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const t = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`lhci collect timed out after ${timeout}ms`));
    }, timeout);

    child.stdout?.on('data', (d) => (out += d.toString()));
    child.stderr?.on('data', (d) => (err += d.toString()));
    child.on('exit', (code) => {
      clearTimeout(t);
      if (code !== 0) {
        reject(new Error(`lhci collect exited ${code}: ${err || out}`));
        return;
      }
      void (async () => {
        try {
          const fs = await import('node:fs/promises');
          const path = await import('node:path');
          const dir = path.resolve('.lighthouseci');
          const files = (await fs.readdir(dir)).filter(
            (f) => f.startsWith('lhr-') && f.endsWith('.json'),
          );
          if (files.length === 0) {
            reject(new Error(`lhci collect produced no LHR in ${dir}`));
            return;
          }
          const newest = files.map((f) => ({ f, t: 0 })).reduce((a, b) => (a.t > b.t ? a : b)).f;
          const json = JSON.parse(await fs.readFile(path.join(dir, newest), 'utf8')) as Lhr;
          resolve(json);
        } catch (e) {
          reject(e);
        }
      })();
    });
  });

  const audits = lhr.audits;
  return {
    performance: lhr.categories.performance?.score ?? 0,
    accessibility: lhr.categories.accessibility?.score ?? 0,
    bestPractices: lhr.categories['best-practices']?.score ?? 0,
    seo: lhr.categories.seo?.score ?? 0,
    metrics: {
      firstContentfulPaint: audits['first-contentful-paint']?.numericValue ?? 0,
      largestContentfulPaint: audits['largest-contentful-paint']?.numericValue ?? 0,
      cumulativeLayoutShift: audits['cumulative-layout-shift']?.numericValue ?? 0,
      totalBlockingTime: audits['total-blocking-time']?.numericValue ?? 0,
      speedIndex: audits['speed-index']?.numericValue ?? 0,
    },
  };
}

export function assertLighthouse(summary: LighthouseSummary, gates: LighthouseAssertion[]): void {
  const failed = gates
    .map((g) => {
      const key =
        g.category === 'best-practices'
          ? 'bestPractices'
          : (g.category as keyof Omit<LighthouseSummary, 'metrics'>);
      const score = summary[key] as number;
      return { ...g, score, ok: score >= g.minScore };
    })
    .filter((r) => !r.ok);

  if (failed.length > 0) {
    const lines = failed.map(
      (f) => `  ${f.category}: ${(f.score * 100).toFixed(1)} < ${(f.minScore * 100).toFixed(1)}`,
    );
    throw new Error(`Lighthouse gate failed:\n${lines.join('\n')}`);
  }
}
