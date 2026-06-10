#!/usr/bin/env tsx
/**
 * Build a single HTML report aggregating the latest run.
 *
 * Consumes:
 *   reports/summary.json    (custom Playwright reporter)
 *   reports/a11y/*.json     (per-test axe attachments)
 *   .lighthouseci/lhr-*.json (latest LHR if present)
 *
 * Produces:
 *   reports/aggregate/index.html
 *
 * The output is self-contained: one HTML file with inline CSS, no JS, no
 * external assets. Open it directly or attach it to a release notes thread.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const REPORTS = path.resolve('reports');
const OUT_DIR = path.join(REPORTS, 'aggregate');

interface Summary {
  status: string;
  total: number;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  durationMs: number;
  byProject: Record<string, { passed: number; failed: number; flaky: number; skipped: number }>;
  failures: Array<{
    title: string;
    project: string;
    file: string;
    error: string;
    duration: number;
  }>;
  a11y: { violations: number; testsWithViolations: number };
  visual: { mismatches: number };
}

function escape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadSummary(): Promise<Summary | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(REPORTS, 'summary.json'), 'utf8')) as Summary;
  } catch {
    return null;
  }
}

async function loadA11y(): Promise<Array<{ file: string; data: unknown }>> {
  const dir = path.join(REPORTS, 'a11y');
  try {
    const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json'));
    return Promise.all(
      files.map(async (f) => ({
        file: f,
        data: JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')),
      })),
    );
  } catch {
    return [];
  }
}

async function loadLhrScores(): Promise<
  Array<{ url: string; performance: number; accessibility: number }>
> {
  try {
    const dir = path.resolve('.lighthouseci');
    const files = (await fs.readdir(dir)).filter(
      (f) => f.startsWith('lhr-') && f.endsWith('.json'),
    );
    return Promise.all(
      files.map(async (f) => {
        const lhr = JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')) as {
          finalUrl: string;
          categories: Record<string, { score: number | null }>;
        };
        return {
          url: lhr.finalUrl,
          performance: lhr.categories.performance?.score ?? 0,
          accessibility: lhr.categories.accessibility?.score ?? 0,
        };
      }),
    );
  } catch {
    return [];
  }
}

async function main(): Promise<void> {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const summary = await loadSummary();
  const a11y = await loadA11y();
  const lhrScores = await loadLhrScores();

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Aggregate report</title>
  <style>
    body { font: 14px/1.5 ui-sans-serif, system-ui, sans-serif; background: #0b0d12; color: #e6e9ef; margin: 0; padding: 24px; }
    h1, h2 { color: #fff; margin: 0 0 8px; }
    h2 { margin-top: 32px; }
    .card { background: #161b25; border: 1px solid #232a37; border-radius: 6px; padding: 16px; margin-top: 12px; }
    .pill { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; }
    .ok { background: rgba(78,163,114,.18); color: #b8e3c8; }
    .bad { background: rgba(214,90,90,.18); color: #f4b3b3; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 8px 10px; border-top: 1px solid #232a37; }
    th { background: #11151c; }
    code { background: #11151c; padding: 2px 4px; border-radius: 4px; }
    pre { background: #11151c; padding: 12px; border-radius: 6px; overflow-x: auto; }
  </style>
</head>
<body>
  <h1>Aggregate report</h1>
  <p>Generated ${new Date().toISOString()}</p>

  <h2>Test summary</h2>
  ${
    summary
      ? `<div class="card">
        <p>Status:
          <span class="pill ${summary.status === 'passed' ? 'ok' : 'bad'}">${escape(summary.status)}</span>
        </p>
        <p>Total ${summary.total}, passed ${summary.passed}, failed ${summary.failed}, flaky ${summary.flaky}, skipped ${summary.skipped}. Duration ${(summary.durationMs / 1000).toFixed(1)}s.</p>
        <table>
          <thead><tr><th>Project</th><th>Passed</th><th>Failed</th><th>Flaky</th><th>Skipped</th></tr></thead>
          <tbody>
            ${Object.entries(summary.byProject)
              .map(
                ([name, p]) =>
                  `<tr><td>${escape(name)}</td><td>${p.passed}</td><td>${p.failed}</td><td>${p.flaky}</td><td>${p.skipped}</td></tr>`,
              )
              .join('')}
          </tbody>
        </table>
        ${
          summary.failures.length === 0
            ? ''
            : `<h3>Failures</h3><ul>${summary.failures
                .map(
                  (f) =>
                    `<li><code>${escape(f.project)}</code> ${escape(f.title)} <small>(${escape(f.file)})</small><pre>${escape(f.error)}</pre></li>`,
                )
                .join('')}</ul>`
        }
      </div>`
      : '<p>No Playwright summary present. Run the suite first.</p>'
  }

  <h2>A11y violations</h2>
  ${
    a11y.length === 0
      ? '<p>No a11y artifacts on disk.</p>'
      : `<div class="card"><table>
        <thead><tr><th>File</th><th>Test</th><th>Project</th><th>Violations</th></tr></thead>
        <tbody>
          ${a11y
            .map((a) => {
              const d = a.data as { test?: string; project?: string; summary?: unknown[] };
              const violations = Array.isArray(d.summary) ? d.summary.length : 0;
              return `<tr><td><code>${escape(a.file)}</code></td><td>${escape(d.test ?? '')}</td><td>${escape(
                d.project ?? '',
              )}</td><td>${violations}</td></tr>`;
            })
            .join('')}
        </tbody>
      </table></div>`
  }

  <h2>Lighthouse</h2>
  ${
    lhrScores.length === 0
      ? '<p>No LHR found in <code>.lighthouseci/</code>. Run <code>npm run lhci</code>.</p>'
      : `<div class="card"><table>
        <thead><tr><th>URL</th><th>Performance</th><th>Accessibility</th></tr></thead>
        <tbody>
          ${lhrScores
            .map(
              (s) =>
                `<tr><td>${escape(s.url)}</td><td>${(s.performance * 100).toFixed(0)}</td><td>${(s.accessibility * 100).toFixed(0)}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table></div>`
  }
</body>
</html>`;

  await fs.writeFile(path.join(OUT_DIR, 'index.html'), html, 'utf8');
  console.info(`Wrote ${path.join(OUT_DIR, 'index.html')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
