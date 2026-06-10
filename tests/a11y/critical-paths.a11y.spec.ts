import { test, expect } from '../../src/fixtures/test.js';
import { STRICT_TAGS } from '../../src/config/axe-rules.js';

// Critical paths get the strict rule set. Marketing pages get the default set.
// See docs/wcag-strategy.md for the difference.

const CRITICAL_PATHS = ['/', '/contact', '/checkout', '/products'];

test.describe('@a11y critical paths', () => {
  for (const route of CRITICAL_PATHS) {
    test(`${route} passes the strict WCAG profile`, async ({ stable, axe }, testInfo) => {
      await stable.goto(route);
      await axe.expectClean(stable, testInfo, { tags: STRICT_TAGS, attachOnSuccess: true });
    });
  }

  test('@smoke modal trap closes on Escape and restores focus', async ({ stable }) => {
    await stable.goto('/');
    const opener = stable.getByRole('button', { name: /watch a 90-second tour/i });
    await opener.click();

    const backdrop = stable.locator('.modal-backdrop[data-open="true"]');
    await expect(backdrop).toBeVisible();

    await stable.keyboard.press('Escape');
    await expect(stable.locator('.modal-backdrop')).toHaveAttribute('data-open', 'false');

    const focused = await stable.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    expect(focused.toLowerCase()).toContain('watch a 90-second tour');
  });

  test('navigation is fully keyboard operable', async ({ stable }) => {
    await stable.goto('/');
    // Tab past skip link and brand to the primary nav.
    await stable.keyboard.press('Tab');
    await stable.keyboard.press('Tab');
    await stable.keyboard.press('Tab');

    const at = await stable.evaluate(() => ({
      tag: document.activeElement?.tagName ?? '',
      text: document.activeElement?.textContent?.trim() ?? '',
    }));
    expect(at.tag).toBe('A');
    expect(at.text.length).toBeGreaterThan(0);

    await stable.keyboard.press('Enter');
    await stable.waitForURL(/\/(products|contact|checkout)?\/?$/);
  });
});
