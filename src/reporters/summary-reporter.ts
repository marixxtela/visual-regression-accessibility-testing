// Custom Playwright reporter that emits a compact summary alongside the
// stock list/html/junit output. The summary is what the CI pipeline reads to
// post a sticky PR comment.

import type {
  Reporter,
  FullConfig,
  FullResult,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import fs from 'node:fs';
import path from 'node:path';

interface Aggregate {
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

export default class SummaryReporter implements Reporter {
  private startedAt = Date.now();
  private results: Array<{ test: TestCase; result: TestResult }> = [];

  onBegin(_config: FullConfig, _suite: Suite): void {
    this.startedAt = Date.now();
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.results.push({ test, result });
  }

  async onEnd(result: FullResult): Promise<void> {
    const agg: Aggregate = {
      total: this.results.length,
      passed: 0,
      failed: 0,
      flaky: 0,
      skipped: 0,
      durationMs: Date.now() - this.startedAt,
      byProject: {},
      failures: [],
      a11y: { violations: 0, testsWithViolations: 0 },
      visual: { mismatches: 0 },
    };

    for (const { test, result: r } of this.results) {
      const proj = test.parent.project()?.name ?? 'unknown';
      agg.byProject[proj] ??= { passed: 0, failed: 0, flaky: 0, skipped: 0 };

      if (r.status === 'passed') {
        agg.passed += 1;
        agg.byProject[proj]!.passed += 1;
        if (r.retry > 0) {
          agg.flaky += 1;
          agg.byProject[proj]!.flaky += 1;
        }
      } else if (r.status === 'failed' || r.status === 'timedOut') {
        agg.failed += 1;
        agg.byProject[proj]!.failed += 1;
        agg.failures.push({
          title: test.title,
          project: proj,
          file: path.relative(process.cwd(), test.location.file),
          error: stripAnsi(r.error?.message ?? r.errors[0]?.message ?? 'unknown'),
          duration: r.duration,
        });
      } else if (r.status === 'skipped') {
        agg.skipped += 1;
        agg.byProject[proj]!.skipped += 1;
      }

      for (const att of r.attachments) {
        if (att.name === 'axe-violations.json' && att.body) {
          try {
            const parsed = JSON.parse(att.body.toString('utf8')) as Array<{ nodes: number }>;
            if (parsed.length > 0) {
              agg.a11y.testsWithViolations += 1;
              agg.a11y.violations += parsed.reduce((a, b) => a + b.nodes, 0);
            }
          } catch {
            // ignore: malformed attachment
          }
        }
        if (att.name.endsWith('-diff.png')) {
          agg.visual.mismatches += 1;
        }
      }
    }

    const outPath = path.resolve('reports/summary.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          status: result.status,
          ...agg,
          ts: new Date().toISOString(),
        },
        null,
        2,
      ),
      'utf8',
    );

    const md = renderMarkdown(agg, result.status);
    fs.writeFileSync(path.resolve('reports/summary.md'), md, 'utf8');

    process.stdout.write(`\nSummary written to ${outPath}\n`);
  }
}

function stripAnsi(input: string): string {
  return input.replace(/\[[0-9;]*m/g, '');
}

function renderMarkdown(agg: Aggregate, status: FullResult['status']): string {
  const lines: string[] = [];
  lines.push(`### Test summary (${status})`);
  lines.push('');
  lines.push(
    `Total: ${agg.total} | Passed: ${agg.passed} | Failed: ${agg.failed} | Flaky: ${agg.flaky} | Skipped: ${agg.skipped}`,
  );
  lines.push(`Duration: ${(agg.durationMs / 1000).toFixed(1)}s`);
  lines.push('');
  lines.push('| Project | Passed | Failed | Flaky | Skipped |');
  lines.push('| --- | ---: | ---: | ---: | ---: |');
  for (const [name, p] of Object.entries(agg.byProject)) {
    lines.push(`| ${name} | ${p.passed} | ${p.failed} | ${p.flaky} | ${p.skipped} |`);
  }
  lines.push('');
  lines.push(
    `A11y: ${agg.a11y.violations} violation node(s) across ${agg.a11y.testsWithViolations} test(s)`,
  );
  lines.push(`Visual: ${agg.visual.mismatches} diff image(s) produced`);

  if (agg.failures.length > 0) {
    lines.push('');
    lines.push('#### Failures');
    for (const f of agg.failures.slice(0, 20)) {
      lines.push(`- \`${f.project}\` ${f.title} (${f.file})`);
      lines.push('  ```');
      lines.push('  ' + f.error.split('\n').slice(0, 4).join('\n  '));
      lines.push('  ```');
    }
    if (agg.failures.length > 20) {
      lines.push(`...and ${agg.failures.length - 20} more.`);
    }
  }

  return lines.join('\n') + '\n';
}
