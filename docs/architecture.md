# Architecture

This suite gates three classes of regression on every pull request: pixel-level visual drift, WCAG conformance, and Web Vitals. They share one Playwright invocation so the toolchain stays small and the CI bill stays predictable.

## What runs and why

| Pipeline          | Tool                                                                                   | What it gates                                                                       | Where it fails                                |
| ----------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------- |
| Visual regression | Playwright `toHaveScreenshot` + a manual `pixelmatch` path                             | Layout drift on the four canonical pages, across three viewports and three engines  | `tests/visual/**`                             |
| Accessibility     | `@axe-core/playwright` with a curated WCAG 2.2 AA profile                              | Rule violations, focus order, keyboard reachability, ARIA live region announcements | `tests/a11y/**`                               |
| Web Vitals        | Browser `PerformanceObserver` for fast feedback + Lighthouse CI for the canonical gate | FCP, LCP, CLS, TBT and category scores                                              | `tests/performance/**` and `lighthouserc.cjs` |
| Helper unit tests | `node:test`                                                                            | Pure logic in `src/helpers` and `src/config`                                        | `tests/unit/**`                               |

## Process flow

```
PR opened
  -> Visual workflow:    install -> playwright (visual project matrix) -> upload diff on failure -> sticky PR comment
  -> A11y workflow:      install -> playwright (a11y grep) -> upload reports/a11y -> sticky PR comment with summary.md
  -> Lighthouse workflow: install -> lhci collect -> lhci assert -> upload .lighthouseci
```

Each pipeline is independent. A red Lighthouse run does not block a green visual run from posting its comment, and vice versa. PR authors can fix one class of failure at a time without losing context.

## Test object boundaries

Tests do not import directly from `@playwright/test`. They import from `src/fixtures/test.ts`, which extends the base fixture with:

- A `stable` page wrapper that runs `settle()` and `freezeAnimations()` after each `goto`. Anything reaching for `page` directly is missing those stabilizers and will flake.
- An `axe` runner pinned to the project-wide rule overrides from `src/config/axe-rules.ts`.
- Auto-collection of console errors and `pageerror` events. The fixture annotates the test rather than failing it, so an unrelated console warning never masks the real failure.

## Project matrix

Five Playwright projects describe the cross-axis:

- `desktop-chromium`, `desktop-firefox`, `desktop-webkit` for engine coverage at 1440x900
- `tablet`, `mobile` using the iPad Pro and iPhone 14 Pro device descriptors
- `perf` exclusive to the performance tests, locked to Chromium for stable budgets

Visual specs run on the five non-perf projects. A11y specs only need one engine because axe-core is engine-agnostic; we still run them on the full matrix to catch focus-order quirks that differ across engines.

## Storage layout

```
snapshots/                  # Baselines, committed
  tests/visual/<spec>/<arg>-<project>.png
  manual/<arg>.png          # For the pixelmatch helper, when needed
reports/                    # Generated, gitignored except for .gitkeeps
  html/                     # Playwright HTML report
  visual-diff/              # pixelmatch diffs from the helper, never from the spec runner
  a11y/<test>-<project>.json
  lighthouse/               # lhci output
  summary.json, summary.md  # Consumed by the PR comment workflow
```

## What this suite deliberately does not do

- It does not run cross-browser visual diffs on every commit. The full matrix runs on PR open and on a nightly schedule; pushes after that only re-run the smoke subset to keep developers moving.
- It does not retry visual failures more than once. Two clean runs in a row tell us nothing useful when the first one was flaky for a reason we did not investigate.
- It does not auto-update baselines from CI. See `docs/visual-baseline-policy.md` for the reasoning.
