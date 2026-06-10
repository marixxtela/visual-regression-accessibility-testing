import { test, expect } from '../../../src/fixtures/test.js';

test.describe('@visual modal', () => {
  test.beforeEach(async ({ stable }) => {
    await stable.goto('/');
    await stable.getByRole('button', { name: /watch a 90-second tour/i }).click();
    await expect(stable.locator('.modal-backdrop[data-open="true"]')).toBeVisible();
  });

  test('modal open state', async ({ stable }) => {
    await expect(stable).toHaveScreenshot('modal-open.png', { fullPage: true });
  });

  test('modal close button focus state', async ({ stable }) => {
    const close = stable.getByRole('button', { name: /^close$/i });
    await close.focus();
    await expect(close).toHaveScreenshot('modal-close-focus.png');
  });
});
