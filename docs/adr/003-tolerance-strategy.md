# ADR 003: Tolerance strategy for visual diffs

Status: Accepted
Date: 2026-04-26
Authors: QA platform

## Context

Pixel-perfect visual testing fails immediately when applied to the real web. Three sources of legitimate variation produce diffs that are not bugs: anti-aliasing across engines, font hinting on different host platforms, and animation residue from transitions the test runner could not catch. Any tolerance number we pick is a compromise between false positives (chase a phantom) and false negatives (miss a real regression).

We had four levers:

1. `threshold` per pixel, the perceptual distance below which a pixel is treated as equal.
2. `maxDiffPixels`, an absolute count of differing pixels before the diff is reported.
3. `maxDiffRatio`, a fraction-of-screen budget.
4. Masks and locator scope, which take regions out of the comparison entirely.

## Decision

Use a small absolute budget combined with a perceptual threshold, **never** a ratio budget on full-page screenshots. Use masks and locator scope for the rest.

| Setting         | Value        | Reason                                                                                                                                                         |
| --------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `threshold`     | 0.15         | Absorbs sub-pixel anti-aliasing differences across engines without hiding real color or position changes.                                                      |
| `maxDiffPixels` | 120          | The empirical 95th percentile of "noise" diffs in our matrix is around 80 pixels. 120 gives headroom without hiding a button shift.                            |
| `maxDiffRatio`  | unset        | A ratio budget scales with image size, which means a regression on a small component is harsher than the same regression on a full page. We want the opposite. |
| `animations`    | `'disabled'` | Hard guarantee, not "best effort."                                                                                                                             |
| `caret`         | `'hide'`     | The blinking caret is a Playwright-internal source of churn.                                                                                                   |
| `scale`         | `'css'`      | Device pixel ratio differences are not regressions.                                                                                                            |

## Reasoning

1. **Absolute pixel budgets fail open on the right thing.** A regression that moves a 32px logo by 4px shows up as a few hundred different pixels, and we catch it. A regression that re-renders one button hover differently across engines on a full page shows up as fewer than 120, and we let it pass. Both are the outcome we want.
2. **Ratios are deceptive at scale.** A 0.01% ratio on a 1440x900 screenshot is 13,000 pixels. That is enough to hide a whole button moving. We rejected ratios for full-page diffs after seeing this in practice.
3. **Masks scale better than tolerance.** When a region is volatile by nature (clock, video, ticker), masking it gives a clean diff for everything else. Tolerance bumps tend to hide the real failure too.
4. **Engine-specific tolerance is a smell.** If a test needs different tolerance per engine to be green, the test is exercising rendering nuance more than product behavior. Restructure the spec to avoid that.

## Trade-offs we accept

- We will let small drifts through. That is the price of not chasing phantoms. The quarterly audit and the manual review of baselines catch what slips.
- Tolerance is global by default. Specs that need a different budget set it inline and document why in a comment.

## When to revisit

If the suite produces more than one false positive per ten merges or one false negative per quarter, reopen this decision. Either side of that bound is a sign the values are wrong for the product as it exists today.
