import { test, expect } from '../../src/fixtures/test.js';
import { ALL_VIEWPORTS } from '../../src/helpers/viewports.js';

// One spec, three viewports. Playwright projects already cross the engine matrix,
// so what changes here is only the layout breakpoint.
test.describe('@visual responsive layout', () => {
  for (const vp of ALL_VIEWPORTS) {
    test(`homepage at ${vp.name} (${vp.width}x${vp.height})`, async ({ stable }) => {
      await stable.setViewportSize({ width: vp.width, height: vp.height });
      await stable.goto('/');
      await expect(stable).toHaveScreenshot(`homepage-${vp.name}.png`, {
        fullPage: true,
        mask: [stable.locator('[data-volatile]')],
      });
    });

    test(`products at ${vp.name}`, async ({ stable }) => {
      await stable.setViewportSize({ width: vp.width, height: vp.height });
      await stable.goto('/products');
      await expect(stable).toHaveScreenshot(`products-${vp.name}.png`, { fullPage: true });
    });
  }
});
