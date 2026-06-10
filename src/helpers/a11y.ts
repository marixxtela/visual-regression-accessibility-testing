import type { Page, TestInfo } from '@playwright/test';
import type { Page as CorePage } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_RUN_OPTIONS,
  DEFAULT_TAGS,
  GLOBAL_DISABLED_RULES,
  type AxeTag,
} from '../config/axe-rules.js';

export interface CheckA11yOptions {
  tags?: AxeTag[];
  disableRules?: string[];
  includeSelectors?: string[];
  excludeSelectors?: string[];
  // Treat 'minor' and 'moderate' as informational rather than failures.
  // Off by default. Flip with care; see docs/wcag-strategy.md.
  ignoreMinor?: boolean;
  // When true, attach the full result JSON even on success (useful for trend reports).
  attachOnSuccess?: boolean;
}

export interface ViolationSummary {
  id: string;
  impact: string;
  help: string;
  helpUrl: string;
  nodes: number;
  targets: string[];
}

export async function runAxe(page: Page, options: CheckA11yOptions = {}) {
  const tags = options.tags ?? DEFAULT_TAGS;
  const disabled = Array.from(new Set([...GLOBAL_DISABLED_RULES, ...(options.disableRules ?? [])]));

  // AxeBuilder's `Page` is typed against playwright-core. @playwright/test's Page
  // is structurally the same but adds test-only methods, hence the explicit cast.
  let builder = new AxeBuilder({ page: page as unknown as CorePage })
    .withTags(tags)
    .options(DEFAULT_RUN_OPTIONS);
  if (disabled.length > 0) builder = builder.disableRules(disabled);
  if (options.includeSelectors?.length) builder = builder.include(options.includeSelectors);
  if (options.excludeSelectors?.length) builder = builder.exclude(options.excludeSelectors);

  return builder.analyze();
}

function summarize(
  violations: Awaited<ReturnType<typeof runAxe>>['violations'],
): ViolationSummary[] {
  return violations.map((v) => ({
    id: v.id,
    impact: v.impact ?? 'unknown',
    help: v.help,
    helpUrl: v.helpUrl,
    nodes: v.nodes.length,
    targets: v.nodes.flatMap((n) => n.target.map((t) => String(t))).slice(0, 8),
  }));
}

function format(summaries: ViolationSummary[]): string {
  return summaries
    .map(
      (v) =>
        `  [${v.impact.toUpperCase()}] ${v.id}: ${v.help}\n` +
        `    ${v.nodes} node(s), e.g. ${v.targets.slice(0, 3).join(', ')}\n` +
        `    ${v.helpUrl}`,
    )
    .join('\n\n');
}

export async function checkA11y(
  page: Page,
  testInfo: TestInfo,
  options: CheckA11yOptions = {},
): Promise<void> {
  const result = await runAxe(page, options);

  let violations = result.violations;
  if (options.ignoreMinor) {
    violations = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  }

  const summaries = summarize(violations);
  await testInfo.attach('axe-violations.json', {
    body: JSON.stringify(summaries, null, 2),
    contentType: 'application/json',
  });

  if (options.attachOnSuccess || violations.length > 0) {
    const outDir = path.resolve('reports/a11y');
    await fs.mkdir(outDir, { recursive: true });
    const slug = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    const fileName = `${slug}-${testInfo.project.name}.json`;
    await fs.writeFile(
      path.join(outDir, fileName),
      JSON.stringify(
        {
          test: testInfo.title,
          project: testInfo.project.name,
          url: page.url(),
          summary: summaries,
          incomplete: result.incomplete.map((i) => ({ id: i.id, nodes: i.nodes.length })),
          ts: new Date().toISOString(),
        },
        null,
        2,
      ),
      'utf8',
    );
  }

  if (violations.length > 0) {
    throw new Error(
      `${violations.length} accessibility violation(s) on ${page.url()}:\n\n${format(summaries)}`,
    );
  }
}
