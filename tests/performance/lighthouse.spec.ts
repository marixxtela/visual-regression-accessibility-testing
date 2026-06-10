import { test, expect } from '@playwright/test';

// These checks run inside the Playwright `perf` project (Chromium only).
// They exist alongside the lhci pipeline so we get an in-test signal without
// pulling in the full Lighthouse runner per test. The lhci gate remains canonical.

test.describe('@perf web vitals smoke', () => {
  test('@smoke homepage paint and layout-shift behave under budget', async ({ page }) => {
    await page.goto('/');

    const metrics = await page.evaluate<{ lcp: number; cls: number; fcp: number }>(
      () =>
        new Promise<{ lcp: number; cls: number; fcp: number }>((resolve) => {
          let lcp = 0;
          let cls = 0;
          let fcp = 0;

          const lcpObs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              lcp = (entry as PerformanceEntry & { startTime: number }).startTime;
            }
          });
          const fcpObs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (entry.name === 'first-contentful-paint') fcp = entry.startTime;
            }
          });
          const clsObs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as Array<
              PerformanceEntry & {
                value: number;
                hadRecentInput: boolean;
              }
            >) {
              if (!entry.hadRecentInput) cls += entry.value;
            }
          });

          lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
          fcpObs.observe({ type: 'paint', buffered: true });
          clsObs.observe({ type: 'layout-shift', buffered: true });

          setTimeout(() => {
            lcpObs.disconnect();
            fcpObs.disconnect();
            clsObs.disconnect();
            resolve({ lcp, cls, fcp });
          }, 3000);
        }),
    );

    expect(metrics.fcp, 'first-contentful-paint').toBeLessThan(2000);
    expect(metrics.lcp, 'largest-contentful-paint').toBeLessThan(2500);
    expect(metrics.cls, 'cumulative-layout-shift').toBeLessThan(0.1);
  });

  test('no render-blocking script over 50kb gzipped', async ({ page }) => {
    const blocking: Array<{ url: string; size: number }> = [];
    page.on('response', async (resp) => {
      const ct = resp.headers()['content-type'] ?? '';
      if (!ct.includes('javascript')) return;
      const req = resp.request();
      const isAsync = (await req.allHeaders())['x-was-deferred'] === '1';
      if (isAsync) return;
      const buf = await resp.body().catch(() => Buffer.alloc(0));
      blocking.push({ url: req.url(), size: buf.byteLength });
    });
    await page.goto('/');
    const tooBig = blocking.filter((b) => b.size > 50_000);
    expect(tooBig, `render-blocking JS over budget: ${JSON.stringify(tooBig)}`).toEqual([]);
  });
});
