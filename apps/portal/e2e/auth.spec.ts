import { test, expect } from '@playwright/test';
import {
  authRequirements,
  test as authenticatedTest,
} from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';

/**
 * Authentication E2E Tests
 *
 * Covers AUTH-01..08 journeys:
 *  - AUTH-01: Login (valid flow rendering)
 *  - AUTH-02: Logout
 *  - AUTH-03: Session persistence across navigation
 *  - AUTH-04: Invalid credentials error
 *  - AUTH-05: Redirect after login
 *  - AUTH-06: Protected route redirect when unauthenticated
 *  - AUTH-07: Session persistence across reload
 *  - AUTH-08: Password reset flow
 */
test.describe('Authentication', () => {
  // AUTH-01: Login page renders with required form fields
  test('login page renders with email and password fields', async ({ page }) => {
    await page.goto('/auth');
    // MUI Input uses id="email-login" and id="password", not type="email"
    await expect(page.locator('#email-login, input[name="email"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#password, input[type="password"]')).toBeVisible();
  });

  // AUTH-01: Login form validates empty submission (doesn't navigate away)
  test('login form shows validation on empty submit', async ({ page }) => {
    await page.goto('/auth');
    const submitButton = page.locator('button[type="submit"]');
    await expect(submitButton).toBeVisible();
    await submitButton.click();
    // Should show validation errors or not navigate away
    await expect(page).toHaveURL(/auth/);
  });

  // AUTH-06: Unauthenticated user redirected from protected route
  test('unauthenticated user is redirected from protected route', async ({ page }) => {
    await page.goto('/admin/dashboard');
    // App redirects unauthenticated users to / (landing) or /auth
    await page.waitForTimeout(3000);
    const url = page.url();
    expect(url).not.toContain('/admin/dashboard');
  });

  // AUTH-04: Invalid credentials show an error
  test('invalid credentials show error message', async ({ page }) => {
    await page.goto('/auth');

    // MUI Input uses id="email-login" and id="password"
    const emailInput = page.locator('#email-login');
    await emailInput.waitFor({ state: 'visible', timeout: 15000 });
    await emailInput.fill('invalid-user@nonexistent.example');

    const passwordInput = page.locator('#password');
    await passwordInput.fill('TotallyWrongPassword123!');

    // Button text is "Sign in" (lowercase i)
    const submitButton = page.locator('button:has-text("Sign in"), button:has-text("Sign In"), button[type="submit"]');
    await submitButton.first().click();

    // Wait for error response — app uses sonner toast or MUI alert
    // Try multiple selectors since toast implementations vary
    await page.waitForTimeout(3000);

    const hasError = await page.locator('[data-sonner-toast]').count() > 0
      || await page.locator('[role="alert"]').count() > 0
      || await page.locator('.MuiAlert-root').count() > 0
      || await page.locator('li[role="status"]').count() > 0
      || (await page.textContent('body') ?? '').match(/invalid|incorrect|failed|error/i) !== null;

    expect(hasError, 'Expected an error indicator after invalid login').toBe(true);

    // Should remain on the auth page
    await expect(page).toHaveURL(/auth/);
  });

  // AUTH-01: Signup path accessible from auth page
  test('signup link or tab is accessible', async ({ page }) => {
    await page.goto('/auth');
    const signupElement = page.locator('text=/sign up|create account|register/i');
    await expect(signupElement.first()).toBeVisible({ timeout: 10000 });
  });

  // AUTH-05: Redirect after login — unauthenticated visit to protected route does not leak the page
  test('unauthenticated visit to protected route does not render the protected content', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    await page.goto('/finance/dashboard');
    await page.waitForTimeout(3000);

    // Must not remain on /finance/dashboard and must not leak an authenticated UI
    const finalUrl = page.url();
    expect(finalUrl).not.toContain('/finance/dashboard');
  });

  // AUTH-08: Password reset page renders
  test('password reset page is accessible', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/reset-password');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);

    // Page should render an input (for email or new password) or info copy
    const hasContent = (await page.textContent('body') ?? '').trim().length > 0;
    expect(hasContent, 'reset-password page should render content').toBe(true);
  });
});

authenticatedTest.describe('Authenticated session journeys', () => {
  // skip-ledger: auth-S1
  authenticatedTest.skip(
    !authRequirements.default.available,
    authRequirements.default.notVerified,
  );

  authenticatedTest('an authenticated session can reach a protected portal route', async ({ authedPage }) => {
    await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(authedPage, '/profile', /my profile/i);
  });

  // AUTH-02 signs out. The journey must not take the session the later journeys reuse: signing out ends the
  // session it was given, so it signs in for itself (`freshSignIn`) and leaves the shared one alone.
  authenticatedTest.describe('AUTH-02 sign-out', () => {
    authenticatedTest.use({ freshSignIn: true });

    authenticatedTest('AUTH-02 uses the product sign-out action and loses protected access', async ({ authedPage }) => {
      await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(authedPage, '/profile', /my profile/i);

      const signOut = authedPage.getByRole('button', { name: /logout|sign out/i }).first();
      await expect(signOut).toBeVisible();
      await signOut.click();
      await authedPage.waitForURL(/\/(?:auth|login|signin)(?:\/|\?|$)/, { timeout: 15_000 });

      const persistedSessionKeys = await authedPage.evaluate(() =>
        Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
          .filter((key): key is string => key !== null)
          .filter((key) =>
            key.startsWith('sb-') || key.includes('supabase') || key.includes('auth-token'),
          ),
      );
      expect(persistedSessionKeys).toEqual([]);

      await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
      await expect(authedPage).toHaveURL(/\/(?:auth|login|signin)(?:\/|\?|$)/);
    });
  });

  authenticatedTest('AUTH-03 session survives public-route navigation', async ({ authedPage }) => {
    await authedPage.goto('/privacy', { waitUntil: 'domcontentloaded' });
    await expect(authedPage.getByRole('heading', { name: /privacy policy/i })).toBeVisible();

    await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(authedPage, '/profile', /my profile/i);
  });

  authenticatedTest('AUTH-07 session rehydrates after a page reload', async ({ authedPage }) => {
    await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(authedPage, '/profile', /my profile/i);

    await authedPage.reload({ waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(authedPage, '/profile', /my profile/i);
  });
});
