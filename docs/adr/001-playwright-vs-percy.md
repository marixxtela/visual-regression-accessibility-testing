# ADR 001: Playwright snapshots over Percy

Status: Accepted
Date: 2026-04-12
Authors: QA platform

## Context

We need cross-browser visual regression coverage on every pull request. The shortlist was Percy (cloud SaaS), Chromatic (Storybook-bound), Applitools (visual AI), and the built-in `toHaveScreenshot` matcher in Playwright backed by `pixelmatch` when we need custom diff regions.

The hidden cost of every option is not the price per snapshot. It is the operational tax: storage of baselines, the access dance to approve them, the dependency on a third party staying online during a release, and the lock-in on the diff format.

## Decision

Use Playwright snapshots as the canonical visual gate. Use `pixelmatch` directly through `src/helpers/visual.ts` for the rare cases where we need a non-Playwright baseline (custom diff regions, baselines computed off-page).

Do not use Percy, Chromatic or Applitools for this product.

## Reasoning

1. **Baselines belong in git.** Reviews happen where the rest of the code is reviewed. There is no separate UI to grant access to, and a baseline change goes through the same pull request as the change that motivated it. This is the single biggest workflow win.
2. **Cross-browser is already in Playwright.** Three engines, three viewports, two platforms. Percy does cross-browser too, but charges per snapshot and treats the matrix as multiplicative billing.
3. **The visual AI argument is weaker than it sounds.** Applitools markets "ignore the things humans would ignore." Most of the false positives those products solve come from clocks, animations, and uncontrolled markup. We solve the same problem with masks and freezes, in code, in the spec. No model needed.
4. **Cost.** A small team with two thousand snapshots per week pays nothing for Playwright. The same workload on Percy or Applitools is a four-figure monthly invoice. We would rather spend that on Lighthouse infrastructure.
5. **Offline reproducibility.** Anyone with a checkout can rerun the whole pipeline. We do not have to keep an external vendor green to debug a failing visual diff.

## Trade-offs we accept

- Baseline PNGs add bytes to git. We track which spec writes how many baselines and trim what no longer earns its keep with `scripts/baseline-purge.ts`.
- The hosted vendors have polished review UIs. We trade that for plain `git diff`-friendly artifacts. The `make baseline-review` helper closes most of the gap.
- We own the operational responsibility for storing diffs on failure. The CI workflow uploads them as artifacts; that is the trade we made.

## When to revisit

If baselines pass a thousand committed files **or** review velocity becomes the bottleneck more than diffing accuracy, reopen this decision. Until then, keep snapshots in git.
