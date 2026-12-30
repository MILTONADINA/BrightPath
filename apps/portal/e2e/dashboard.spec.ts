import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

test.describe('Dashboard & App Shell', () => {
  // skip-ledger: users-S1
  test.skip(!authRequirements.default.available, authRequirements.default.notVerified);

  test('app shell renders navigation sidebar', async ({ authedPage }) => {
    await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(authedPage, '/profile', /my profile/i);
    // Look for navigation elements
    const nav = authedPage.locator('nav, [role="navigation"]');
    await expect(nav.first()).toBeVisible({ timeout: 5000 });
  });

  test('app loads without crashing', async ({ authedPage }) => {
    const errors: string[] = [];
    authedPage.on('pageerror', (err) => errors.push(err.message));
    await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(authedPage, '/profile', /my profile/i);
    expect(realPageErrors(errors)).toHaveLength(0);
  });

  test('responsive: mobile viewport does not break layout', async ({ authedPage }) => {
    await authedPage.setViewportSize({ width: 375, height: 812 });
    await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(authedPage, '/profile', /my profile/i);
    // No horizontal overflow
    const bodyWidth = await authedPage.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await authedPage.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 20); // small tolerance
  });
});
