import { test, expect } from '../../../src/fixtures/test.js';

test.describe('@visual button states', () => {
  test.beforeEach(async ({ stable }) => {
    await stable.goto('/');
  });

  test('primary cta default state', async ({ stable }) => {
    const btn = stable.getByRole('link', { name: /start a trial/i }).first();
    await expect(btn).toHaveScreenshot('btn-primary-default.png');
  });

  test('secondary cta default state', async ({ stable }) => {
    const btn = stable.getByRole('button', { name: /watch a 90-second tour/i });
    await expect(btn).toHaveScreenshot('btn-secondary-default.png');
  });

  test('secondary cta hover state', async ({ stable }) => {
    const btn = stable.getByRole('button', { name: /watch a 90-second tour/i });
    await btn.hover();
    await expect(btn).toHaveScreenshot('btn-secondary-hover.png');
  });

  test('primary cta active state', async ({ stable }) => {
    const btn = stable.getByRole('link', { name: /start a trial/i }).first();
    await btn.hover();
    await stable.mouse.down();
    await expect(btn).toHaveScreenshot('btn-primary-active.png');
    await stable.mouse.up();
  });
});
