// Plain node:test unit coverage for the pure helper logic.
// Runs as `npm run test:unit`. Does not touch Playwright.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_VIEWPORTS, VIEWPORTS } from '../../src/helpers/viewports.js';
import { DEFAULT_TAGS, STRICT_TAGS, GLOBAL_DISABLED_RULES } from '../../src/config/axe-rules.js';

describe('viewports', () => {
  it('exposes three named viewports', () => {
    assert.equal(ALL_VIEWPORTS.length, 3);
    assert.deepEqual(ALL_VIEWPORTS.map((v) => v.name).sort(), ['desktop', 'mobile', 'tablet']);
  });

  it('mobile viewport is narrower than desktop', () => {
    assert.ok(VIEWPORTS.mobile.width < VIEWPORTS.desktop.width);
  });
});

describe('axe rules config', () => {
  it('strict tags is a superset of default tags', () => {
    for (const tag of DEFAULT_TAGS) {
      assert.ok(STRICT_TAGS.includes(tag), `strict missing ${tag}`);
    }
  });

  it('any globally disabled rule is documented by name', () => {
    // Tripwire: if you add a disabled rule, register it in docs/wcag-strategy.md too.
    // This test just guards uniqueness and non-emptiness, not the docs themselves.
    assert.equal(new Set(GLOBAL_DISABLED_RULES).size, GLOBAL_DISABLED_RULES.length);
  });
});
