// Lighthouse CI gate. Budgets are tight on purpose.
// See docs/wcag-strategy.md for the a11y score floor reasoning.
module.exports = {
  ci: {
    collect: {
      url: [
        'http://127.0.0.1:4173/',
        'http://127.0.0.1:4173/products',
        'http://127.0.0.1:4173/contact',
        'http://127.0.0.1:4173/checkout',
      ],
      numberOfRuns: 3,
      startServerCommand: 'node demo-site/server.js',
      startServerReadyPattern: 'listening on',
      startServerReadyTimeout: 30000,
      settings: {
        preset: 'desktop',
        chromeFlags: '--no-sandbox --headless=new',
        throttlingMethod: 'simulate',
        skipAudits: ['uses-http2', 'canonical'],
      },
    },
    assert: {
      // No preset. The lighthouse:no-pwa preset bundles dozens of opinionated
      // micro-audits that report NaN scores against a simple static page and
      // produce noise without signal. The explicit set below is what we defend.
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
        'first-contentful-paint': ['error', { maxNumericValue: 2000 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'total-blocking-time': ['error', { maxNumericValue: 200 }],
        interactive: ['error', { maxNumericValue: 3500 }],
        'speed-index': ['warn', { maxNumericValue: 3000 }],
        // axe rules duplicated by Lighthouse. Trust the axe-core suite as the source of truth.
        'aria-allowed-attr': 'off',
        'aria-required-attr': 'off',
        'color-contrast': 'off',
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: './reports/lighthouse',
      reportFilenamePattern: '%%PATHNAME%%-%%DATETIME%%.report.%%EXTENSION%%',
    },
    server: {},
  },
};
