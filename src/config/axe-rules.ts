// WCAG selection and explicit overrides.
// Any rule disabled here must be cited in docs/wcag-strategy.md with a reason.
// Adding a rule? Bump the version comment so reviewers know to re-audit.
// Last audit: 2026-05-26.

import type { RunOptions } from 'axe-core';

export type AxeTag =
  | 'wcag2a'
  | 'wcag2aa'
  | 'wcag21a'
  | 'wcag21aa'
  | 'wcag22a'
  | 'wcag22aa'
  | 'best-practice'
  | 'experimental';

export const DEFAULT_TAGS: AxeTag[] = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Strict mode: opt in to WCAG 2.2 AAA where we can keep it green.
// Use for critical paths only. AAA is not a target for the whole product.
export const STRICT_TAGS: AxeTag[] = [...DEFAULT_TAGS, 'wcag22a'];

// Rules we deliberately ignore.
// Each entry must be defended in docs/wcag-strategy.md.
export const GLOBAL_DISABLED_RULES: string[] = [
  // 'color-contrast-enhanced' would only matter at AAA. We do not target AAA globally.
  'color-contrast-enhanced',
  // 'region' flags landmarks on standalone widget fixtures that don't ship with a wrapper.
  // Re-enable per-test when checking full pages (see DEFAULT_RUN_OPTIONS).
  'region',
];

// Default run options for the axe runner.
// Reviewers: changing 'reporter' breaks the JSON shape consumed by our PR comment script.
export const DEFAULT_RUN_OPTIONS: RunOptions = {
  resultTypes: ['violations', 'incomplete'],
  reporter: 'v2',
  preload: false,
};
