# Projeto 05 — Visual Regression + Accessibility Testing

> Suite de testes visuais e de acessibilidade com Playwright + axe-core + Lighthouse CI + pixelmatch. Diff visual, conformidade WCAG e performance web tudo na mesma pipeline.

Visual regression + a11y é um diferencial enorme porque toca em coisas que devs **odeiam** descobrir em produção: um botão desalinhou, um contraste falhou WCAG, o LCP regrediu. Quem automatiza isso vira herói.

---

## 1. O que esse projeto demonstra

- **Visual regression** com Playwright snapshots + pixelmatch
- **Accessibility testing** com axe-core integrado
- **WCAG 2.2** compliance (A, AA, AAA)
- **Lighthouse CI** com budgets de performance
- **Cross-browser snapshots** (Chromium, Firefox, WebKit)
- **Multi-viewport** (mobile, tablet, desktop)
- **Tolerance configurável** (anti-flaky)
- **Reports HTML** publicados
- **PR comments** automáticos com diff visual

## 2. Stack

| Ferramenta | Função |
|-----------|--------|
| **Playwright** | Engine de browser + snapshots nativos |
| **@axe-core/playwright** | Auditoria a11y dentro do teste |
| **pixelmatch** + **pngjs** | Comparação pixel a pixel customizada |
| **Lighthouse CI** | Métricas Web Vitals + a11y score |
| **pa11y** | Auditoria a11y standalone (CLI extra) |
| **html-validate** | Validação semântica de HTML |

## 3. Apps alvo

- App próprio (melhor opção pra mostrar evolução do design)
- Site público com permissão (sites pessoais, demos)
- **Demo storybook** — testar componentes isolados é elegante

## 4. Estrutura

```
visual-regression-accessibility/
├── .github/
│   └── workflows/
│       ├── visual.yml
│       ├── a11y.yml
│       └── lighthouse.yml
├── docs/
│   ├── architecture.md
│   ├── wcag-strategy.md          # Quais regras, quais excluir e por quê
│   ├── visual-baseline-policy.md # Quando atualizar snapshot
│   └── adr/
│       ├── 001-playwright-vs-percy.md
│       ├── 002-axe-core-vs-pa11y.md
│       └── 003-tolerance-strategy.md
├── src/
│   ├── pages/
│   ├── helpers/
│   │   ├── a11y.ts               # Wrapper axe-core
│   │   ├── visual.ts             # Snapshot helper com mask
│   │   ├── viewports.ts          # Constantes
│   │   └── lighthouse.ts
│   └── config/
│       └── axe-rules.ts          # Regras WCAG configuradas
├── tests/
│   ├── visual/
│   │   ├── homepage.visual.spec.ts
│   │   ├── components/
│   │   │   ├── button.visual.spec.ts
│   │   │   └── modal.visual.spec.ts
│   │   └── responsive/
│   │       └── responsive.spec.ts
│   ├── a11y/
│   │   ├── homepage.a11y.spec.ts
│   │   ├── forms.a11y.spec.ts
│   │   └── critical-paths.a11y.spec.ts
│   └── performance/
│       └── lighthouse.spec.ts
├── snapshots/                     # Baselines
├── reports/
│   ├── visual-diff/
│   ├── a11y/
│   └── lighthouse/
├── lighthouserc.cjs
├── playwright.config.ts
├── tsconfig.json
├── package.json
├── Makefile
└── README.md
```

## 5. Helper a11y

```typescript
// src/helpers/a11y.ts
import { Page, expect, TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

interface A11yOptions {
  includeRules?: string[];
  excludeRules?: string[];
  tags?: ('wcag2a' | 'wcag2aa' | 'wcag21a' | 'wcag21aa' | 'wcag22aa' | 'best-practice')[];
  disableRules?: string[];
}

export async function checkA11y(
  page: Page,
  testInfo: TestInfo,
  opts: A11yOptions = {}
): Promise<void> {
  const tags = opts.tags ?? ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

  let builder = new AxeBuilder({ page }).withTags(tags);
  if (opts.disableRules) builder = builder.disableRules(opts.disableRules);

  const result = await builder.analyze();

  await testInfo.attach('a11y-report', {
    body: JSON.stringify(result.violations, null, 2),
    contentType: 'application/json',
  });

  if (result.violations.length > 0) {
    const summary = result.violations
      .map(v => `[${v.impact?.toUpperCase()}] ${v.id}: ${v.help} (${v.nodes.length} nodes)\n  ${v.helpUrl}`)
      .join('\n\n');
    throw new Error(`Violações de acessibilidade:\n${summary}`);
  }
}
```

## 6. Teste a11y

```typescript
// tests/a11y/homepage.a11y.spec.ts
import { test } from '@playwright/test';
import { checkA11y } from '../../src/helpers/a11y';

test.describe('Acessibilidade — Homepage', () => {
  test('homepage não tem violações WCAG 2.2 AA', async ({ page }, testInfo) => {
    await page.goto('/');
    await checkA11y(page, testInfo, {
      tags: ['wcag2a', 'wcag2aa', 'wcag22aa'],
    });
  });

  test('formulário de contato é acessível', async ({ page }, testInfo) => {
    await page.goto('/contact');
    await page.getByLabel('Email').click();
    await checkA11y(page, testInfo);
  });

  test('navegação por teclado funciona', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => document.activeElement?.tagName);
    expect(first).toBeDefined();

    // Tabula até o primeiro link e ativa
    for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/.+/);
  });
});
```

## 7. Visual regression com Playwright snapshots

```typescript
// playwright.config.ts (trecho)
export default defineConfig({
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100,
      threshold: 0.2,           // 20% tolerância por pixel
      animations: 'disabled',
      caret: 'hide',
    },
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'tablet',           use: { ...devices['iPad Pro'] } },
    { name: 'mobile',           use: { ...devices['iPhone 14 Pro'] } },
  ],
});
```

```typescript
// tests/visual/homepage.visual.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Visual regression — Homepage', () => {
  test('homepage match snapshot', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Esconde elementos voláteis (ex: timestamp, banner com data)
    await page.locator('[data-test="timestamp"]').evaluate(el => el.style.visibility = 'hidden');

    await expect(page).toHaveScreenshot('homepage.png', {
      fullPage: true,
      mask: [page.locator('[data-test="hero-video"]')],  // ignora vídeo do hero
    });
  });

  test('botão CTA em hover', async ({ page }) => {
    await page.goto('/');
    const cta = page.getByRole('button', { name: /começar/i });
    await cta.hover();
    await expect(cta).toHaveScreenshot('cta-hover.png');
  });
});
```

## 8. Visual diff customizado (extra)

```typescript
// src/helpers/visual.ts
import { Page } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import fs from 'node:fs';

export async function compareWithBaseline(
  page: Page,
  name: string,
  threshold = 0.1
): Promise<{ diffPixels: number; total: number }> {
  const actual = await page.screenshot({ fullPage: true });
  const baselinePath = `snapshots/${name}.png`;

  if (!fs.existsSync(baselinePath)) {
    fs.writeFileSync(baselinePath, actual);
    return { diffPixels: 0, total: 0 };
  }

  const baseline = PNG.sync.read(fs.readFileSync(baselinePath));
  const current = PNG.sync.read(actual);
  const { width, height } = baseline;
  const diff = new PNG({ width, height });

  const diffPixels = pixelmatch(baseline.data, current.data, diff.data, width, height, { threshold });

  if (diffPixels > 0) {
    fs.writeFileSync(`reports/visual-diff/${name}-diff.png`, PNG.sync.write(diff));
  }

  return { diffPixels, total: width * height };
}
```

## 9. Lighthouse CI

```javascript
// lighthouserc.cjs
module.exports = {
  ci: {
    collect: {
      url: [
        'http://localhost:3000/',
        'http://localhost:3000/products',
        'http://localhost:3000/checkout',
      ],
      numberOfRuns: 3,
      startServerCommand: 'npm run start',
    },
    assert: {
      preset: 'lighthouse:no-pwa',
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
        'first-contentful-paint': ['error', { maxNumericValue: 2000 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'total-blocking-time': ['error', { maxNumericValue: 200 }],
      },
    },
    upload: { target: 'temporary-public-storage' },
  },
};
```

## 10. GitHub Actions

```yaml
# .github/workflows/visual.yml
name: Visual regression
on: [pull_request]

jobs:
  visual:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npx playwright test --grep @visual --reporter=html
      - name: Upload diff on failure
        if: failure()
        uses: actions/upload-artifact@v4
        with: { name: visual-diff, path: test-results/ }
      - name: Comment on PR
        if: failure()
        uses: marocchino/sticky-pull-request-comment@v2
        with:
          message: |
            ⚠️ Visual regression detectada. [Ver artefatos](${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }})
```

```yaml
# .github/workflows/a11y.yml
name: Accessibility
on: [pull_request, push]
jobs:
  a11y:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test --grep @a11y
      - uses: actions/upload-artifact@v4
        if: always()
        with: { name: a11y-report, path: reports/a11y/ }
```

```yaml
# .github/workflows/lighthouse.yml
name: Lighthouse
on: [pull_request]
jobs:
  lhci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm install -g @lhci/cli@0.13.x
      - run: lhci autorun
```

## 11. README

```markdown
# Visual & A11y Testing Suite

[![Visual](https://img.shields.io/github/actions/workflow/status/marixxtela/visual-regression-accessibility/visual.yml?label=visual)]()
[![A11y](https://img.shields.io/github/actions/workflow/status/marixxtela/visual-regression-accessibility/a11y.yml?label=a11y)]()
[![Lighthouse](https://img.shields.io/github/actions/workflow/status/marixxtela/visual-regression-accessibility/lighthouse.yml)]()

> Visual regression cross-browser + WCAG 2.2 AA + Lighthouse budgets, tudo na mesma pipeline.

![Diff demo](docs/diff.gif)

## 🎯 Coverage

- **WCAG 2.2** níveis A, AA e seleção de AAA
- **3 viewports**: 1440px, 1024px, 390px
- **3 engines**: Chromium, Firefox, WebKit
- **Lighthouse budgets**: LCP < 2.5s, CLS < 0.1, FCP < 2s
```

## 12. Roadmap

### Semana 1
- [ ] Playwright + axe-core integration
- [ ] Primeiros testes a11y em 3 páginas
- [ ] Strategy de regras (quais excluir e por quê)

### Semana 2
- [ ] Visual regression em 5+ páginas
- [ ] Multi-viewport
- [ ] Mask de elementos voláteis

### Semana 3
- [ ] Lighthouse CI configurado
- [ ] Budgets de performance e a11y
- [ ] Pipeline comentando no PR

### Semana 4
- [ ] pa11y CLI como segunda opinião
- [ ] html-validate
- [ ] README + ADRs + GIF de demo

## 13. Pontos pra entrevista

1. **"Cobertura WCAG 2.2 AA com axe-core e validação por keyboard navigation"** — dois ângulos de a11y.
2. **"Visual regression com mask de elementos voláteis"** — sabe lidar com flaky.
3. **"Lighthouse budgets quebram CI quando LCP regride"** — performance como first-class.
4. **"Pipeline comenta no PR com diff anexado"** — preocupação com DX.

## 14. Pegadinhas

- ❌ Snapshot só em Chromium (sempre cross-browser).
- ❌ Não mascarar elementos voláteis (banner, timestamp, video).
- ❌ Ignorar regras a11y sem justificar em ADR.
- ❌ Não rodar com `prefers-reduced-motion: reduce`.

---

**Próximo:** [06-chaos-engineering-resilience](../06-chaos-engineering-resilience/MANUAL.md)
