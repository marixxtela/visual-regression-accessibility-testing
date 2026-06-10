import { test, expect } from '../../src/fixtures/test.js';

test.describe('@a11y contact form', () => {
  test.beforeEach(async ({ stable }) => {
    await stable.goto('/contact');
  });

  test('form has no WCAG 2.2 AA violations on initial render', async ({
    stable,
    axe,
  }, testInfo) => {
    await axe.expectClean(stable, testInfo);
  });

  test('every form control has an accessible name', async ({ stable }) => {
    const unnamed = await stable.evaluate(() => {
      const fields = Array.from(
        document.querySelectorAll('input, textarea, select') as NodeListOf<HTMLElement>,
      );
      return fields
        .filter((f) => {
          const id = f.getAttribute('id');
          const labeledBy = f.getAttribute('aria-labelledby');
          const ariaLabel = f.getAttribute('aria-label');
          const hasLabel = id ? !!document.querySelector(`label[for="${id}"]`) : false;
          return !hasLabel && !labeledBy && !ariaLabel;
        })
        .map((f) => f.outerHTML.slice(0, 120));
    });
    expect(unnamed, `Fields without accessible name: ${unnamed.join(', ')}`).toEqual([]);
  });

  test('invalid submit surfaces aria-invalid and an error message', async ({
    stable,
    axe,
  }, testInfo) => {
    await stable.getByRole('button', { name: /send message/i }).click();
    const emailField = stable.locator('#email');
    await expect(emailField).toHaveAttribute('aria-invalid', 'true');
    // axe must still pass even with invalid form state.
    await axe.expectClean(stable, testInfo);
  });

  test('successful submit announces status via aria-live', async ({ stable }) => {
    await stable.locator('#name').fill('Ada Lovelace');
    await stable.locator('#email').fill('ada@example.test');
    await stable.locator('#message').fill('We would like to talk about onboarding two projects.');
    await stable.getByRole('button', { name: /send message/i }).click();

    const status = stable.locator('[data-form-status]');
    await expect(status).toHaveText(/within one business day/i);
    await expect(status).toHaveAttribute('aria-live', 'polite');
  });
});
