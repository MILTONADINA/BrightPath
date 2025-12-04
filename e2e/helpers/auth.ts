/**
 * Authentication Helper for E2E Tests
 *
 * Provides utilities to authenticate users in Playwright tests.
 * Uses test users from the test environment.
 */

import { Page } from '@playwright/test';

export interface TestUser {
  email: string;
  password: string;
  role: string;
}

export const TEST_USERS: Record<string, TestUser> = {
  platformAdmin: {
    email: 'platform.admin@test.schoolhub',
    password: 'Test@2025!',
    role: 'platform_admin',
  },
  owner: {
    email: 'owner@test.schoolhub',
    password: 'Test@2025!',
    role: 'owner',
  },
  principal: {
    email: 'principal@test.schoolhub',
    password: 'Test@2025!',
    role: 'principal',
  },
  admin: {
    email: 'admin@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
  },
  finance: {
    email: 'finance@test.schoolhub',
    password: 'Test@2025!',
    role: 'finance',
  },
  teacher: {
    email: 'teacher@test.schoolhub',
    password: 'Test@2025!',
    role: 'teacher',
  },
  examOfficer: {
    email: 'exam.officer@test.schoolhub',
    password: 'Test@2025!',
    role: 'exam_officer',
  },
  hod: {
    email: 'hod@test.schoolhub',
    password: 'Test@2025!',
    role: 'hod',
  },
  parent: {
    email: 'parent@test.schoolhub',
    password: 'Test@2025!',
    role: 'parent',
  },
  student: {
    email: 'student@test.schoolhub',
    password: 'Test@2025!',
    role: 'student',
  },
};

/**
 * Authenticate a user in the application
 * @param page - Playwright page instance
 * @param user - Test user to authenticate
 * @param options - Optional authentication options
 * @returns Promise that resolves when authentication is complete
 * @throws Error if authentication fails after retries
 */
export async function authenticateUser(
  page: Page,
  user: TestUser,
  options: { retries?: number; timeout?: number } = {}
): Promise<void> {
  const { retries = 2, timeout = 120000 } = options; // 2 minutes default for slow hardware
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Navigate to auth page
      await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout });
      // Use domcontentloaded instead of networkidle to avoid hanging
      await page.waitForLoadState('domcontentloaded', { timeout: 10000 }); // 2 minutes
      await page.waitForSelector('body', { state: 'visible', timeout: 10000 }).catch(() => {}); // 2 minutes

      // Wait for auth form to be visible with multiple selector strategies
      const emailField = page.getByLabel(/email/i)
        .or(page.getByPlaceholder(/email/i))
        .or(page.locator('input[type="email"]'))
        .first();

      const passwordField = page.getByLabel(/password/i)
        .or(page.getByPlaceholder(/password/i))
        .or(page.locator('input[type="password"]'))
        .first();

      await emailField.waitFor({ state: 'visible', timeout: 10000 }); // 2 minutes
      await passwordField.waitFor({ state: 'visible', timeout: 10000 }); // 2 minutes

      // Clear any existing values
      await emailField.clear();
      await passwordField.clear();

      // Fill in credentials
      await emailField.fill(user.email);
      await passwordField.fill(user.password);

      // Wait a moment for form to be ready
      await page.waitForTimeout(100);

      // Click sign in button with multiple selector strategies
      const signInButton = page.getByRole('button', { name: /sign in|log in|submit/i })
        .or(page.locator('button[type="submit"]'))
        .first();

      await signInButton.waitFor({ state: 'visible', timeout: 10000 }); // 2 minutes
      await signInButton.click();

      // Wait for navigation away from auth page (successful login)
      // Also handle potential error messages
      try {
        // Wait for either navigation or error message
        const result = await Promise.race([
          page.waitForURL(
            (url) => !url.pathname.includes('/auth') && !url.pathname.includes('/login'),
            { timeout: 10000 } // 2 minutes
          ).then(() => ({ type: 'success' as const })),
          // Also wait for error notifications that might appear
          page.waitForSelector('[role="alert"], .text-destructive, .error-message, [class*="notification"]', {
            timeout: 10000, // 2 minutes
            state: 'visible'
          }).then(async () => {
            // Check for "Failed to fetch" or network errors
            const errorText = await page.locator('[role="alert"], .text-destructive, .error-message, [class*="notification"]')
              .first()
              .textContent()
              .catch(() => 'Unknown error');

            // Check if it's a network/Supabase connection error
            if (errorText.toLowerCase().includes('failed to fetch') ||
                errorText.toLowerCase().includes('network error') ||
                errorText.toLowerCase().includes('load failed')) {
              throw new Error(`Supabase connection failed: ${errorText}. Check that Supabase is running and VITE_SUPABASE_URL is correct.`);
            }

            return { type: 'error' as const, message: errorText };
          }).catch(() => null),
        ]).catch(() => null);

        // Verify we're not on an error page
        const currentUrl = page.url();
        if (currentUrl.includes('/auth') || currentUrl.includes('/login')) {
          // Check for error messages more thoroughly
          const errorSelectors = [
            '[role="alert"]',
            '.text-destructive',
            '.error-message',
            '[class*="notification"]',
            '[class*="error"]',
            'text=/failed|error|invalid/i'
          ];

          for (const selector of errorSelectors) {
            const errorElement = page.locator(selector).first();
            const hasError = await errorElement.isVisible({ timeout: 10000 }).catch(() => false); // 2 minutes

            if (hasError) {
              const errorText = await errorElement.textContent().catch(() => 'Unknown error');

              // Provide helpful error message for connection issues
              if (errorText.toLowerCase().includes('failed to fetch') ||
                  errorText.toLowerCase().includes('network error')) {
                throw new Error(
                  `Supabase connection failed: ${errorText}\n` +
                  `Please verify:\n` +
                  `1. Supabase is running (run 'supabase status')\n` +
                  `2. VITE_SUPABASE_URL in .env.local points to correct URL\n` +
                  `3. Test users exist (run 'npx tsx scripts/create-test-users.ts')`
                );
              }

              throw new Error(`Authentication failed: ${errorText}`);
            }
          }

          throw new Error('Still on auth page after login attempt - check Supabase connection and test user credentials');
        }

        // Wait for page to fully load (use domcontentloaded to avoid hanging)
        await page.waitForLoadState('domcontentloaded', { timeout: 10000 }); // 2 minutes
        await page.waitForSelector('body', { state: 'visible', timeout: 10000 }).catch(() => {}); // 2 minutes

        // Wait for profile to be fully loaded (this prevents Account Setup Incomplete errors)
        await waitForProfileLoaded(page, 120000); // 2 minutes

        // Verify authentication succeeded
        const authenticated = await isAuthenticated(page);
        if (!authenticated) {
          throw new Error('Authentication verification failed');
        }

        // Success - return early
        return;
      } catch (urlError) {
        // If URL didn't change, check for error messages
        const errorMessage = page.locator('[role="alert"], .text-destructive, .error-message').first();
        const hasError = await errorMessage.isVisible({ timeout: 10000 }).catch(() => false); // 2 minutes

        if (hasError) {
          const errorText = await errorMessage.textContent().catch(() => 'Unknown error');
          throw new Error(`Authentication failed: ${errorText}`);
        }

        throw urlError;
      }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // If this is the last attempt, throw the error
      if (attempt === retries) {
        throw new Error(
          `Authentication failed after ${retries + 1} attempts. Last error: ${lastError.message}`
        );
      }

      // Wait before retrying
      await page.waitForTimeout(1000);

      // Clear any error state
      await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {
        // If reload fails, try navigating again
        page.goto('/auth', { waitUntil: 'domcontentloaded' });
      });
    }
  }
}

/**
 * Wait for user profile to be fully loaded (tenant_id and school_id must be present)
 * This prevents "Account Setup Incomplete" errors
 * @param page - Playwright page instance
 * @param timeout - Maximum time to wait in ms
 */
export async function waitForProfileLoaded(page: Page, timeout: number = 120000): Promise<void> { // 2 minutes default
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    // Check if Account Setup Incomplete alert is visible
    const setupAlert = page.locator('text=/Account Setup Incomplete|Complete Your Setup/i');
    const hasAlert = await setupAlert.isVisible({ timeout: 10000 }).catch(() => false); // 2 minutes

    if (!hasAlert) {
      // Profile is loaded - wait a bit more for any async updates
      await page.waitForTimeout(500);
      return;
    }

    // Wait a bit and check again
    await page.waitForTimeout(500);
  }

  // If we get here, alert is still visible after timeout
  // This means test user is missing tenant_id or school_id
  throw new Error(
    'Account Setup Incomplete alert still visible after timeout. ' +
    'Test user is missing tenant_id or school_id. ' +
    'Run: npx tsx scripts/create-test-users.ts to fix test users.'
  );
}

/**
 * Check if user is authenticated by looking for auth indicators
 * @param page - Playwright page instance
 * @returns true if authenticated, false otherwise
 */
export async function isAuthenticated(page: Page): Promise<boolean> {
  const currentUrl = page.url();

  // If on auth page, not authenticated
  if (currentUrl.includes('/auth') || currentUrl.includes('/login')) {
    return false;
  }

  // Check for Account Setup Incomplete alert - if visible, auth succeeded but profile incomplete
  const setupAlert = page.locator('text=/Account Setup Incomplete|Complete Your Setup/i');
  const hasSetupAlert = await setupAlert.isVisible({ timeout: 10000 }).catch(() => false); // 2 minutes

  if (hasSetupAlert) {
    // User is authenticated but profile is incomplete
    return false; // Not fully authenticated
  }

  // Check for authenticated indicators (user menu, dashboard, etc.)
  const hasUserMenu = await page
    .locator('[data-testid="user-menu"], [aria-label*="user"], [aria-label*="account"]')
    .isVisible({ timeout: 10000 }) // 2 minutes
    .catch(() => false);

  const hasDashboard = await page
    .getByRole('heading', { name: /dashboard|welcome|overview/i })
    .isVisible({ timeout: 10000 }) // 2 minutes
    .catch(() => false);

  // Check for navigation/sidebar (indicates authenticated state)
  const hasNavigation = await page
    .locator('nav, aside, [role="navigation"]')
    .first()
    .isVisible({ timeout: 10000 }) // 2 minutes
    .catch(() => false);

  // Check localStorage/sessionStorage for auth tokens
  const hasAuthToken = await page.evaluate(() => {
    try {
      // Check for Supabase session or auth tokens
      const keys = Object.keys(localStorage);
      return keys.some(key =>
        key.includes('auth') ||
        key.includes('session') ||
        key.includes('supabase')
      );
    } catch {
      return false;
    }
  }).catch(() => false);

  return hasUserMenu || hasDashboard || (hasNavigation && hasAuthToken);
}

/**
 * Sign out the current user
 * @param page - Playwright page instance
 */
export async function signOut(page: Page): Promise<void> {
  // First check if already signed out
  const currentUrl = page.url();
  if (currentUrl.includes('/auth') || currentUrl.includes('/login')) {
    return;
  }

  // Try multiple strategies to find and click sign out
  const strategies = [
    // Strategy 1: User menu dropdown
    async () => {
      const userMenu = page.locator('[data-testid="user-menu"], [aria-label*="user"], [aria-label*="account"]');
      const isVisible = await userMenu.isVisible({ timeout: 10000 }).catch(() => false); // 2 minutes
      if (isVisible) {
        await userMenu.click();
        const signOutButton = page.getByRole('button', { name: /sign out|log out|logout/i });
        await signOutButton.first().click({ timeout: 10000 }); // 2 minutes
        return true;
      }
      return false;
    },
    // Strategy 2: Direct sign out button
    async () => {
      const signOutButton = page.getByRole('button', { name: /sign out|log out|logout/i }).first();
      const isVisible = await signOutButton.isVisible({ timeout: 10000 }).catch(() => false); // 2 minutes
      if (isVisible) {
        await signOutButton.click();
        return true;
      }
      return false;
    },
    // Strategy 3: Clear auth storage and navigate
    async () => {
      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
      await page.goto('/auth', { waitUntil: 'domcontentloaded' });
      return true;
    },
  ];

  // Try each strategy until one works
  for (const strategy of strategies) {
    try {
      const success = await strategy();
      if (success) {
        // Wait for redirect to auth page
        await page.waitForURL((url) => url.pathname.includes('/auth'), { timeout: 10000 }).catch(() => { // 2 minutes
          // If URL doesn't change, that's OK - we cleared storage
        });
        return;
      }
    } catch (error) {
      // Try next strategy
      continue;
    }
  }

  // If all strategies fail, at least clear storage
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

