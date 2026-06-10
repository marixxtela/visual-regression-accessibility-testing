# Visual Regression and Accessibility Suite

[![ci](https://img.shields.io/github/actions/workflow/status/marixxtela/visual-regression-accessibility/ci.yml?label=ci)](.github/workflows/ci.yml)
[![visual](https://img.shields.io/github/actions/workflow/status/marixxtela/visual-regression-accessibility/visual.yml?label=visual)](.github/workflows/visual.yml)
[![a11y](https://img.shields.io/github/actions/workflow/status/marixxtela/visual-regression-accessibility/a11y.yml?label=a11y)](.github/workflows/a11y.yml)
[![lighthouse](https://img.shields.io/github/actions/workflow/status/marixxtela/visual-regression-accessibility/lighthouse.yml?label=lighthouse)](.github/workflows/lighthouse.yml)
![Playwright](https://img.shields.io/badge/Playwright-1.49.1-2EAD33?logo=playwright&logoColor=white)
![axe-core](https://img.shields.io/badge/axe--core-4.10-663399)
![Lighthouse CI](https://img.shields.io/badge/Lighthouse%20CI-0.14-F44B21?logo=lighthouse&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/node-20.18.1-339933?logo=node.js&logoColor=white)
![WCAG 2.2 AA](https://img.shields.io/badge/WCAG-2.2%20AA-0A7B83)

A Playwright-based quality gate that catches three classes of front-end regression on every pull request to a static demo site: pixel-level visual drift via cross-browser screenshot comparison, WCAG 2.2 accessibility violations via axe-core, and Web Vitals and performance budgets via Lighthouse CI plus an in-browser PerformanceObserver smoke check. It demonstrates QA value by unifying visual, accessibility, and performance testing in one toolchain with a strict no-auto-baseline policy, opinionated thresholds, custom reporting that posts sticky PR comments, and operator tooling for reviewing and pruning baselines.

The test target is a vanilla Node static server that hosts a four-page demo site (home, products, contact, checkout).

## What It Covers

Three categories of regression are expensive to find in production and cheap to find in CI:

- A button moves a few pixels and breaks a marketing screenshot.
- A contrast change passes design review but fails WCAG.
- A bundle grows and LCP slips above 2.5 seconds on the conversion page.

This suite catches all three on the same pull request that introduces them. Concrete capabilities:

- A single Playwright invocation gates three failure surfaces: visual diff, WCAG 2.2 conformance, and Web Vitals.
- Cross-browser visual matrix across Chromium, Firefox, and WebKit, plus tablet (iPad Pro 11) and mobile (iPhone 14 Pro) viewport projects, plus an engine-locked performance project.
- A custom `stable` page fixture that settles network and fonts, freezes animations, and annotates console and page errors in the HTML report without failing the test.
- A custom `axe` fixture with curated WCAG tag profiles (default AA, strict adds `wcag22a`) and documented globally disabled rules (`color-contrast-enhanced`, `region`).
- A manual `pixelmatch` plus `pngjs` comparison helper with size-mismatch detection and a CI guard that refuses to auto-seed missing baselines.
- A custom summary reporter that emits `reports/summary.json` and `reports/summary.md` (per-project pass, fail, flaky, and skip counts, a11y violation counts, visual mismatch counts), consumed by the PR-comment jobs.
- Lighthouse CI config (`lighthouserc.cjs`) with explicit category and metric budgets over four demo URLs.
- Operator scripts: interactive baseline review (git-status driven keep, revert, diff), orphan baseline purge (dry-run by default), a self-contained aggregate-report HTML generator, and a publish-report tarball script.
- A strict baseline policy enforced by tooling and docs: no CI auto-update of baselines, at most one retry on CI, and push runs scoped to the smoke subset.
- A vanilla dependency-free Node static server with gzip for text resources so Lighthouse is not penalized, auto-started via the Playwright `webServer` block.
- Architecture docs, WCAG strategy, visual baseline policy, and three ADRs.
- Dependabot config grouping npm (Playwright, lint) and GitHub Actions updates weekly.

## Test Types

| Type | Coverage |
| --- | --- |
| Visual regression | Playwright `toHaveScreenshot` across Chromium, Firefox, and WebKit and tablet and mobile viewports, plus a manual `pixelmatch` and `pngjs` diff path |
| Accessibility | axe-core with the WCAG 2.2 AA default profile and a strict profile for critical paths, plus keyboard and focus-order, landmark, heading-outline, form accessible-name, and aria-live assertions |
| Performance and Web Vitals | An in-browser PerformanceObserver smoke spec for FCP, LCP, CLS, and a render-blocking JS budget, plus Lighthouse CI as the canonical gate |
| Unit | node:test over pure helper logic (viewports and axe rule config) |

## Tech Stack

| Area | Tooling |
| --- | --- |
| Language | TypeScript 5.7 |
| Runtime | Node.js 20.18.1 (engines require >=20.10) |
| Test runner | Playwright / @playwright/test 1.49.1 |
| Accessibility | @axe-core/playwright 4.10.1 with axe-core 4.10.2 |
| Performance | Lighthouse CI (@lhci/cli 0.14.0) |
| Manual diff path | pixelmatch 6 with pngjs 7 |
| Unit runner | node:test via tsx |
| Lint and format | ESLint 9 with @typescript-eslint 8, Prettier 3.4 |
| CI | GitHub Actions |
| Package manager | npm |
| Target server | Vanilla Node http static server |

## Project Matrix

| Project | Engine | Viewport | What runs |
| --- | --- | --- | --- |
| `desktop-chromium` | Chromium | 1440x900 | visual and a11y |
| `desktop-firefox` | Firefox | 1440x900 | visual |
| `desktop-webkit` | WebKit | 1440x900 | visual |
| `tablet` | Chromium | iPad Pro 11 | visual |
| `mobile` | Chromium | iPhone 14 Pro | visual |
| `perf` | Chromium | Desktop Chrome | performance only |

Keyboard-driven a11y assertions need a desktop keyboard, so they run on `desktop-chromium` only. Performance is engine-specific, so the `perf` project is locked to Chromium to keep Lighthouse comparable.

## Getting Started

### Prerequisites

- Node.js 20.18.1 (per `.nvmrc`; `package.json` engines require >=20.10), ideally via nvm.
- npm (the repo uses `package-lock.json`; install with `npm ci`).
- Playwright browsers (Chromium, Firefox, WebKit) installed via `npx playwright install --with-deps`. The CI visual job uses the pinned Playwright Docker image instead.
- `make` (optional, for the Makefile targets) and bash.
- Chrome or Chromium available for Lighthouse CI. The Lighthouse workflow runs headless with `--no-sandbox`.

### Install and Run

```bash
nvm use
npm ci
npx playwright install --with-deps
make serve &
make test
```

The `webServer` block in `playwright.config.ts` also starts the demo target automatically, so you can skip `make serve` for one-off runs.

## Usage and Running Tests

The npm scripts are the source of truth. The Makefile wraps the common ones.

### npm scripts

```bash
npm run demo:serve           # start the vanilla Node static demo server
npm test                     # run the full Playwright suite
npm run test:visual          # run only @visual-tagged tests
npm run test:visual:update   # update visual snapshots for @visual tests
npm run test:a11y            # run only @a11y-tagged tests
npm run test:perf            # run only @perf-tagged tests
npm run test:smoke           # run only the @smoke fast subset (the CI gate)
npm run test:unit            # run node:test helper unit tests via tsx
npm run lhci                 # run Lighthouse CI autorun (collect and assert)
npm run lhci:collect         # Lighthouse CI collect step only
npm run lhci:assert          # Lighthouse CI assert step only
npm run report               # open the last Playwright HTML report (reports/html)
npm run baseline:review      # interactive review of new and changed visual baselines
npm run baseline:purge       # dry-run prune of orphan baselines
npm run format:check         # Prettier check
npm run format               # Prettier write
npm run lint                 # ESLint over the repo
npm run typecheck            # tsc --noEmit
npm run clean                # remove reports, test-results, playwright-report, .lighthouseci
```

### Makefile targets

```bash
make serve                   # start the demo target site
make test                    # run the full Playwright suite
make test-visual             # @visual tests, all projects
make test-a11y               # @a11y tests
make test-perf               # @perf, locked to the perf project
make test-smoke              # ~30s subset, what CI gates on
make update-baselines        # refresh snapshots (read docs/visual-baseline-policy.md first)
make baseline-review         # walk new and modified baselines, approve interactively
make baseline-purge          # remove orphan baselines whose specs no longer exist
make lhci                    # run the canonical Lighthouse gate
make report                  # open the last Playwright HTML report
make ci                      # run install, lint, typecheck, test, and lhci locally
```

## Lighthouse Budgets

`lighthouserc.cjs` collects three runs over four demo URLs (`/`, `/products`, `/contact`, `/checkout`) with the desktop preset, then asserts explicit budgets:

| Assertion | Level | Threshold |
| --- | --- | --- |
| `categories:performance` | error | minScore 0.9 |
| `categories:accessibility` | error | minScore 0.95 |
| `categories:best-practices` | warn | minScore 0.9 |
| `categories:seo` | warn | minScore 0.9 |
| `first-contentful-paint` | error | <= 2000 ms |
| `largest-contentful-paint` | error | <= 2500 ms |
| `cumulative-layout-shift` | error | <= 0.1 |
| `total-blocking-time` | error | <= 200 ms |
| `interactive` | error | <= 3500 ms |
| `speed-index` | warn | <= 3000 ms |

The accessibility rules duplicated by both axe-core and Lighthouse (`aria-allowed-attr`, `aria-required-attr`, `color-contrast`) are turned off in Lighthouse so the axe-core suite stays the single source of truth.

## Continuous Integration

Four GitHub Actions workflows gate every pull request and push to `main`.

| Workflow | Gates |
| --- | --- |
| `.github/workflows/ci.yml` | Static checks: typecheck, ESLint, Prettier check, and node:test unit tests in a single `static` job (Node from `.nvmrc`). |
| `.github/workflows/visual.yml` | Visual regression across a `desktop-chromium`, `desktop-firefox`, `desktop-webkit` matrix inside the pinned `mcr.microsoft.com/playwright:v1.49.1-jammy` container. Runs on PR, push to `main`, a nightly cron, and `workflow_dispatch`. Uploads diff and HTML report artifacts and posts a sticky PR comment from `reports/summary.md`. |
| `.github/workflows/a11y.yml` | Accessibility suite (`@a11y` grep, `desktop-chromium` only) with cached Playwright Chromium. Uploads `reports/a11y` and posts a sticky PR comment from `summary.md`. |
| `.github/workflows/lighthouse.yml` | Lighthouse CI gate. Installs `@lhci/cli` and runs `lhci autorun` against the demo site. Uploads `.lighthouseci` and `reports/lighthouse` and posts a sticky PR comment. |

## Baseline Policy

This suite deliberately refuses to:

- Auto-update baselines from CI. See `docs/visual-baseline-policy.md`.
- Retry visual failures more than once. A second clean run on the same code is not evidence.
- Run the full matrix on every push to a branch. PR-open and nightly runs cover that. Pushes after the first run re-run only the smoke subset.

When a visual test fails, download the diff artifact, open `reports/visual-diff/*-diff.png` (red pixels mark the regression), and either update the baseline locally per the policy if the change is intentional or fix the markup or styling if it is not. The interactive `baseline-review` script walks new and changed baselines so each can be kept or reverted, and `baseline-purge` performs a dry-run prune of orphans.

## Project Structure

```
.
├── .github/workflows/      # ci, visual, a11y, lighthouse
├── demo-site/              # vanilla Node static target server
│   └── public/             # four-page demo: index, products, contact, checkout
├── docs/                   # architecture, wcag-strategy, visual-baseline-policy
│   └── adr/                # 001 Playwright vs Percy, 002 axe-core vs pa11y, 003 tolerance
├── reports/               # generated output (gitignored)
├── scripts/               # baseline-review, baseline-purge, aggregate-report, publish-report.sh
├── snapshots/             # committed visual baselines
├── src/
│   ├── config/            # axe rule overrides
│   ├── fixtures/          # the shared test object (stable and axe fixtures)
│   ├── helpers/           # a11y, visual, lighthouse, viewports, wait
│   └── reporters/         # summary reporter consumed by the PR-comment jobs
├── tests/
│   ├── visual/
│   ├── a11y/
│   ├── performance/
│   └── unit/
├── Makefile
├── lighthouserc.cjs
├── playwright.config.ts
├── tsconfig.json
├── eslint.config.js
├── .nvmrc
├── MANUAL.md
└── README.md
```

## Documentation

Read these in order if you are new to the repo:

- `docs/architecture.md` for the shape of the pipeline.
- `docs/visual-baseline-policy.md` for what to do when a screenshot fails.
- `docs/wcag-strategy.md` for what the a11y profile covers and what it does not.
- `docs/adr/` for the three decisions behind the current shape: Playwright over Percy, axe-core over pa11y, and the tolerance strategy.
- `MANUAL.md` for extended operator documentation.

## License

Internal. This repository is not intended for public reuse.
