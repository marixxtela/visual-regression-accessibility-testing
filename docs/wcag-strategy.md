# WCAG strategy

## What we test against

The default profile is **WCAG 2.2 AA** (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`). Every page in the product runs against this profile and must come back clean.

Critical paths (`/`, `/contact`, `/checkout`, `/products`) also run against the **strict profile**, which adds `wcag22a`. These are the paths where the cost of a failed task to a user is high: account creation, contact, conversion, and the comparison table that drives the conversion. Marketing pages do not get the strict profile because the failure modes there are reversible and low-stakes.

We do **not** target AAA across the product. AAA is opt-in per page and shows up in the strict profile only where it is realistic to keep green forever. Targeting AAA broadly produces compliance theater: noise that drowns out the AA violations that actually matter.

## Disabled rules and why

Every rule listed in `GLOBAL_DISABLED_RULES` in `src/config/axe-rules.ts` is justified here. If a new rule is disabled in code without an entry here, the PR should be rejected.

### `color-contrast-enhanced`

Targets AAA contrast (7:1 for body text). The product targets AA contrast (4.5:1) and runs against the design system to keep that floor. AAA contrast would force a redesign with no measurable user benefit on the audiences this product serves.

### `region`

The axe `region` rule expects every element to live inside a recognized landmark. Standalone component fixtures (modal, button, badge) live outside a `<main>` and trigger false positives. The rule is re-enabled implicitly whenever a test calls `checkA11y` without overriding it, because the disabled list does not propagate to per-test overrides. The full-page tests in `tests/a11y/` still flag missing landmarks.

## Incomplete results

axe distinguishes `violations` (a rule failed) from `incomplete` (the rule could not decide). We only fail on `violations`. The runner attaches a count of `incomplete` items to the JSON report so trends are visible without blocking the build. If `incomplete` counts climb over a release, that is the signal to audit a specific page manually.

## Keyboard reachability and focus order

axe-core does not test focus order. We back it with explicit keyboard tests in `tests/a11y/critical-paths.a11y.spec.ts`:

- Tab from the document root reaches the skip link first.
- Skip link target is the `<main>` element.
- Modal traps focus while open and restores focus to the opener when closed.
- Escape closes the modal.

These four behaviors are the difference between "passes axe" and "actually usable with a keyboard." Anything new that opens a layer (popover, drawer, sheet) gets the same four checks.

## Reduced motion

Playwright runs the suite with `reducedMotion: 'reduce'` set in the launch options. This matches the experience of any user with the OS preference set. CSS in the demo site respects `prefers-reduced-motion: no-preference` and degrades gracefully when it is not honored. Future components must follow the same pattern.

## Audit cadence

- Per PR: axe runs everywhere, focus checks run on critical paths.
- Nightly: the full suite runs on the five-project matrix.
- Once per quarter: a manual audit walks the strict-profile pages with a screen reader (VoiceOver on macOS by convention) and records findings in `reports/manual-audits/YYYY-QN.md`. The next quarter's audit must close the prior quarter's findings or document why they were waived.
