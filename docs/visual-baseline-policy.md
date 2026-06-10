# Visual baseline policy

Visual baselines are not test outputs. They are reviewed artifacts. The rules below are why this suite does not flake itself into uselessness over time.

## When to update a baseline

A baseline should be refreshed only when at least one of the following is true:

1. A design change has been agreed and is the explicit subject of the pull request.
2. A platform-level rendering change (font subset, browser version pin, OS version) lands in the same pull request that updates the baseline.
3. The diff is a known, named source of flakiness for which a permanent suppression has been added in the same PR (mask, locator scope, animation freeze).

If none of these apply, the failing diff is the bug. Do not chase a clean run by accepting whatever the latest pixels show.

## How to update a baseline

```
# Locally, against a clean checkout matching CI:
make update-baselines

# Then, walk the diffs:
make baseline-review

# This walks every changed PNG and asks for an approval keystroke.
# Unapproved diffs are reverted from git automatically.
```

The reviewer commits the resulting baselines alongside the code change that motivated them. The commit message must include "baseline" so a `git log --grep` can audit them later.

## Never do this

- Update baselines from CI on a green run. CI runs may legitimately drift between weeks (browser bump, font cache, GPU class) and seeding from CI freezes that drift in.
- Update a baseline because the test is "flaky." Find the source of the flake. Mask, scope or freeze. Updating the baseline does not make the flake go away; it just lets it bite a different reviewer next week.
- Land a baseline change in a PR that also changes test logic. The two have different review checklists. Split the PR.

## Acceptable tolerance

`maxDiffPixels: 120` and `threshold: 0.15` are configured per project. These are sized to absorb sub-pixel anti-aliasing differences across engines without hiding meaningful drift. Raise them only if a per-test failure shows the existing tolerance is not enough; document the bump in the spec with a one-line reason.

## What we mask

Mask elements that change for reasons unrelated to the test:

- Anything marked `data-volatile` in the demo site (timestamps, ticking metrics).
- Hero media that cycles (`[data-test="hero-video"]`).
- Anything driven by clocks or external IDs.

Masks are added in the spec with `mask: [page.locator(...)]`. They are not a substitute for fixing flaky markup; they are the contract that says "this region is not part of the visual surface we care about."

## Storage

Baselines live in `snapshots/` under the same path as their spec. They are committed to the repository. Manual `pixelmatch` baselines (when the spec needs a custom comparison path) live in `snapshots/manual/` and follow the same review rules.

## Audit trail

When a PR includes baseline changes, the PR comment template asks for:

- The reason the baseline changed.
- A link to the design ticket if applicable.
- Confirmation that the diff was reviewed locally before committing.

If any of those three are missing, request changes and do not merge.
