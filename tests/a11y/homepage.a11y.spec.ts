import { test, expect } from '../../src/fixtures/test.js';

test.describe('@a11y homepage', () => {
  test('@smoke homepage has no WCAG 2.2 AA violations', async ({ stable, axe }, testInfo) => {
    await stable.goto('/');
    await axe.expectClean(stable, testInfo);
  });

  test('homepage exposes a single primary navigation landmark', async ({ stable }) => {
    await stable.goto('/');
    const navs = await stable.getByRole('navigation', { name: /primary/i }).all();
    expect(navs).toHaveLength(1);
  });

  test('skip link is reachable on first Tab and targets main', async ({ stable }) => {
    await stable.goto('/');
    await stable.keyboard.press('Tab');
    const focused = await stable.evaluate(() => {
      const el = document.activeElement;
      return {
        tag: el?.tagName ?? '',
        text: el?.textContent?.trim() ?? '',
        href: el?.getAttribute('href') ?? '',
      };
    });
    expect(focused.tag).toBe('A');
    expect(focused.text.toLowerCase()).toContain('skip');
    expect(focused.href).toBe('#main');
  });

  test('headings form a logical outline', async ({ stable }) => {
    await stable.goto('/');
    const levels = await stable.evaluate(() =>
      Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((h) =>
        Number(h.tagName.substring(1)),
      ),
    );
    expect(levels.length).toBeGreaterThan(0);
    expect(levels[0]).toBe(1);
    // No level should jump by more than one beyond the previous one.
    for (let i = 1; i < levels.length; i++) {
      const prev = levels[i - 1]!;
      const cur = levels[i]!;
      expect(cur - prev).toBeLessThanOrEqual(1);
    }
  });
});
