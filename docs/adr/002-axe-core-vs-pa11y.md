# ADR 002: axe-core as the primary a11y engine, pa11y as second opinion only

Status: Accepted
Date: 2026-04-19
Authors: QA platform

## Context

There are two credible open-source accessibility engines: axe-core (Deque) and HTMLCS (used inside pa11y). Lighthouse also runs a subset of axe-core, which means the choice already lands in our pipeline through the Lighthouse gate.

We need to decide which engine **fails the build** and which engine, if any, runs as a second opinion.

## Decision

- **axe-core** is the gate. It runs inside Playwright through `@axe-core/playwright`, on every pull request, with the WCAG 2.2 AA tag set.
- **pa11y** is available as a CLI helper but is not wired into CI. It exists for manual second opinions when an axe-core result is contested.
- **Lighthouse axe rules** are disabled in `lighthouserc.cjs`. We do not want the same rule failing in two places under two different names.

## Reasoning

1. **axe-core has fewer false positives** in the categories we care about (forms, ARIA, color contrast). pa11y's HTMLCS engine flags more "best practice" issues that are not WCAG failures, and we found ourselves arguing about them rather than fixing real bugs.
2. **axe-core sits inside the test.** That means the failure attaches to the spec, not to a separate CLI step. It is easier for a contributor to fix axe failures because they can rerun a single Playwright test instead of the whole audit.
3. **Lighthouse already runs axe.** Disabling Lighthouse's axe-rule audits prevents duplicated noise and keeps Lighthouse focused on what it is best at: scoring performance and category aggregates.
4. **pa11y is the right shape for ad-hoc audits.** When a contributor wants to walk an external page (a partner site, a draft on a staging URL), pa11y on the command line is the right tool. Wiring it into CI would add maintenance for a use case we hit once a quarter.

## Trade-offs we accept

- We trust one vendor (Deque) for the rule set. Their cadence is reasonable and the project is widely used. The mitigation is the manual quarterly audit described in `docs/wcag-strategy.md`.
- pa11y is not enforced anywhere. Anyone who wants to use it can run `npx pa11y https://...` locally. We treat that as a feature, not a gap.

## When to revisit

If Deque changes the open-source rule set in a way that produces material drift from WCAG (it has not in three years), or if we adopt a new component framework whose markup confuses axe-core, reopen this decision.
