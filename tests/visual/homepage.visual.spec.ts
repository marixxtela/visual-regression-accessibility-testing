import { test, expect } from '../../src/fixtures/test.js';

test.describe('@visual homepage', () => {
  test('@smoke full page matches baseline', async ({ stable }) => {
    await stable.goto('/');
    await expect(stable).toHaveScreenshot('homepage.png', {
      fullPage: true,
      mask: [stable.locator('[data-volatile]')],
    });
  });

  test('hero section matches baseline', async ({ stable }) => {
    await stable.goto('/');
    const hero = stable.locator('section[aria-labelledby="hero-heading"]');
    await expect(hero).toBeVisible();
    await expect(hero).toHaveScreenshot('hero.png', {
      mask: [stable.locator('[data-volatile]')],
    });
  });

  test('cta hover state matches baseline', async ({ stable }) => {
    await stable.goto('/');
    const cta = stable.getByRole('link', { name: /start a trial/i }).first();
    await cta.hover();
    await expect(cta).toHaveScreenshot('cta-hover.png');
  });

  test('cta focus-visible state matches baseline', async ({ stable }, testInfo) => {
    // WebKit does not advance keyboard focus through links the same way Chromium does,
    // and mobile/tablet device descriptors do not emit Tab focus rings. Skip those.
    test.skip(
      ['desktop-webkit', 'tablet', 'mobile'].includes(testInfo.project.name),
      'focus-ring screenshot is only meaningful on desktop Chromium and Firefox',
    );
    await stable.goto('/');
    for (let i = 0; i < 5; i++) await stable.keyboard.press('Tab');
    const focused = stable.locator(':focus');
    await expect(focused).toBeVisible();
    await expect(focused).toHaveScreenshot('focus-ring.png');
  });
});
