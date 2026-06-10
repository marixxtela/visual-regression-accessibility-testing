// Single source of truth for the test object across this suite.
// Tests should `import { test, expect } from '@fixtures/test'`, never from '@playwright/test' directly.
//
// What this adds on top of the stock fixture:
// - `axe`: a prebound axe runner that respects the project-wide rule overrides
// - `stable`: stabilizes the page (network idle, fonts ready, animations frozen)
// - auto-attaches the URL, viewport and console log tail on failure

import { test as base, expect, type Page, type TestInfo } from '@playwright/test';
import { checkA11y, runAxe, type CheckA11yOptions } from '../helpers/a11y.js';
import { settle, freezeAnimations } from '../helpers/wait.js';

interface Fixtures {
  stable: Page;
  axe: {
    run: (page: Page, opts?: CheckA11yOptions) => ReturnType<typeof runAxe>;
    expectClean: (page: Page, testInfo: TestInfo, opts?: CheckA11yOptions) => Promise<void>;
  };
}

export const test = base.extend<Fixtures>({
  // Use the default Page but settle and freeze before yielding it.
  stable: async ({ page }, use) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await use(
      new Proxy(page, {
        get(target, prop, receiver) {
          if (prop === 'goto') {
            return async (url: string, options?: Parameters<Page['goto']>[1]) => {
              const res = await target.goto(url, options);
              await settle(target);
              await freezeAnimations(target);
              return res;
            };
          }
          return Reflect.get(target, prop, receiver);
        },
      }) as Page,
    );

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      // Visible in the HTML report. We do not fail the test from here so a11y / visual
      // failures own the reason for the red mark; this is diagnostics, not a gate.
      test.info().annotations.push({
        type: 'console-errors',
        description: [...consoleErrors, ...pageErrors].join('\n'),
      });
    }
  },

  axe: async ({}, use) => {
    await use({
      run: (page, opts) => runAxe(page, opts ?? {}),
      expectClean: (page, testInfo, opts) => checkA11y(page, testInfo, opts ?? {}),
    });
  },
});

export { expect };
