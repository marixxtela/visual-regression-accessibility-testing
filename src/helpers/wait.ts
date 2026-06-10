import type { Page } from '@playwright/test';

// `networkidle` alone is not enough: fonts, lazy images and layout-shifting
// scripts settle after the network goes quiet. This helper waits for the things
// that actually move pixels around.

export interface SettleOptions {
  fonts?: boolean;
  images?: boolean;
  network?: boolean;
  rafTicks?: number;
  timeoutMs?: number;
}

const DEFAULTS: Required<SettleOptions> = {
  fonts: true,
  images: true,
  network: true,
  rafTicks: 2,
  timeoutMs: 10_000,
};

export async function settle(page: Page, options: SettleOptions = {}): Promise<void> {
  const opts = { ...DEFAULTS, ...options };

  if (opts.network) {
    await page.waitForLoadState('networkidle', { timeout: opts.timeoutMs });
  }

  await page.evaluate(
    async ({ fonts, images, rafTicks }) => {
      if (fonts && 'fonts' in document) {
        try {
          await (document as Document).fonts.ready;
        } catch {
          // older engines without document.fonts return undefined; ignore.
        }
      }
      if (images) {
        const imgs = Array.from(document.images);
        await Promise.all(
          imgs
            .filter((i) => !i.complete)
            .map(
              (i) =>
                new Promise<void>((resolve) => {
                  i.addEventListener('load', () => resolve(), { once: true });
                  i.addEventListener('error', () => resolve(), { once: true });
                }),
            ),
        );
      }
      for (let i = 0; i < rafTicks; i++) {
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
      }
    },
    { fonts: opts.fonts, images: opts.images, rafTicks: opts.rafTicks },
  );
}

// Force any CSS or JS animation to its final frame.
// Some libraries set inline transitions that ignore `animations: 'disabled'`.
export async function freezeAnimations(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        transition-duration: 0s !important;
        transition-delay: 0s !important;
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        animation-iteration-count: 1 !important;
        caret-color: transparent !important;
      }
      html { scroll-behavior: auto !important; }
    `,
  });
}
