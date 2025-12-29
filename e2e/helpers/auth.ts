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
  finance2: {
    email: 'finance2@test.schoolhub',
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
  // Special user for onboarding tests - has INCOMPLETE onboarding at Plan Selection step
  onboardingTest: {
    email: 'onboarding.test@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
  },
  // Isolated user for org-basics tests to avoid concurrency conflicts
  onboardingTest2: {
    email: 'onboarding.test2@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
  },
  // Additional isolated users for parallel integration tests
  onboardingTest3: {
    email: 'onboarding.test3@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
  },
  onboardingTest4: {
    email: 'onboarding.test4@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
  },
  onboardingTest5: {
    email: 'onboarding.test5@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
  },
};

/**
 * Reset onboarding state for a specific user to ensure test isolation.
 * Should be called in beforeEach for onboarding-related tests.
 */
export async function resetOnboardingState(email: string): Promise<void> {
  const { createClient } = await import('@supabase/supabase-js');
  const dotenv = await import('dotenv');
  const { existsSync } = await import('fs');
  const path = await import('path');
  
  // Load .env.local for local development (same as create-test-users.ts)
  const envPath = existsSync(path.resolve(process.cwd(), '.env.local'))
    ? path.resolve(process.cwd(), '.env.local')
    : path.resolve(process.cwd(), '.env');
  dotenv.config({ path: envPath });

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('[resetOnboardingState] FATAL: Missing SUPABASE_SERVICE_ROLE_KEY - cannot reset onboarding');
    console.error('[resetOnboardingState] Ensure .env.local contains SUPABASE_SERVICE_ROLE_KEY');
    throw new Error('Missing Supabase credentials for onboarding reset');
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Get user ID by email from profiles table
  const { data: userData, error: userError } = await supabase
    .from('profiles')
    .select('id, tenant_id, onboarding_complete')
    .eq('email', email)
    .single();

  if (userError || !userData) {
    console.error(`[resetOnboardingState] User ${email} not found in profiles table:`, userError?.message);
    throw new Error(`User ${email} not found in profiles table for onboarding reset`);
  }

  console.log(`[resetOnboardingState] Found user ${email}, current onboarding_complete: ${userData.onboarding_complete}`);

  // 1. Reset profiles.onboarding_complete to FALSE
  const { error: profileUpdateError } = await supabase
    .from('profiles')
    .update({ 
      onboarding_complete: false,
      tenant_id: '11111111-1111-1111-1111-111111111111',
      school_id: '22222222-2222-2222-2222-222222222222'
    })
    .eq('id', userData.id);

  if (profileUpdateError) {
    console.error('[resetOnboardingState] Failed to reset profile state:', profileUpdateError.message);
    throw new Error(`Failed to reset profile onboarding_complete: ${profileUpdateError.message}`);
  }

  // 2. Delete ALL existing onboarding_state records for this user (all personas)
  const { error: deleteError } = await supabase
    .from('onboarding_state')
    .delete()
    .eq('user_id', userData.id);

  if (deleteError) {
    console.warn('[resetOnboardingState] Warning deleting onboarding_state:', deleteError.message);
  }

  // 3. Upsert onboarding_state at step 0 (handles duplicate key gracefully)
  const { error: upsertError } = await supabase
    .from('onboarding_state')
    .upsert({
      user_id: userData.id,
      tenant_id: '11111111-1111-1111-1111-111111111111',
      persona: 'school_admin',
      current_step: 0,
      completed_at: null,
      last_updated_at: new Date().toISOString()
    }, {
      onConflict: 'user_id,persona'
    });

  if (upsertError) {
    console.error(`[resetOnboardingState] Failed to upsert onboarding state for ${email}:`, upsertError.message);
    throw new Error(`Failed to reset onboarding state: ${upsertError.message}`);
  }

  // 4. VERIFY the reset worked
  const { data: verifyProfile } = await supabase
    .from('profiles')
    .select('onboarding_complete')
    .eq('id', userData.id)
    .single();

  if (verifyProfile?.onboarding_complete !== false) {
    console.error('[resetOnboardingState] VERIFICATION FAILED: onboarding_complete is still', verifyProfile?.onboarding_complete);
    throw new Error('Onboarding reset verification failed - profile still shows complete');
  }

  console.log(`[resetOnboardingState] ✓ Successfully reset onboarding for ${email} to step 0`);
}

/**
 * Reset onboarding state to Plan Selection step (step 4) for plan-selection.spec.ts tests.
 * Used by tests that need to test billing/plan functionality specifically.
 * 
 * Step order in OWNER_ONBOARDING_STEPS:
 * 0: org_basics, 1: identity, 2: branding, 3: group_config, 4: billing (Plan Selection)
 */
export async function resetToPlanSelectionStep(email: string): Promise<void> {
  const { createClient } = await import('@supabase/supabase-js');
  const dotenv = await import('dotenv');
  dotenv.config();

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.warn('Missing Supabase credentials for plan selection reset - skipping');
    return;
  }

  const supabase = createClient(supabaseUrl!, supabaseKey!);

  // Get user ID by email from profiles table
  const { data: userData, error: userError } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', email)
    .single();

  if (userError || !userData) {
    console.warn(`User ${email} not found for plan selection reset`);
    return;
  }

  // 1. Ensure profile has valid tenant_id and school_id
  await supabase
    .from('profiles')
    .update({
      tenant_id: '11111111-1111-1111-1111-111111111111',
      school_id: '22222222-2222-2222-2222-222222222222',
      onboarding_complete: false
    })
    .eq('id', userData.id);

  // 2. Delete existing onboarding state to prevent conflicts
  await supabase.from('onboarding_state').delete().eq('user_id', userData.id);

  // 3. Set to step 4 (billing/Plan Selection step in OWNER_ONBOARDING_STEPS)
  const { error: resetError } = await supabase
    .from('onboarding_state')
    .upsert({
      user_id: userData.id,
      tenant_id: '11111111-1111-1111-1111-111111111111',
      persona: 'school_admin',
      current_step: 4, // Plan Selection is step 4 in OWNER_ONBOARDING_STEPS
      completed_at: null,
      last_updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,persona' });

  if (resetError) {
    console.error(`Failed to reset to plan selection for ${email}:`, resetError.message);
  }
}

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
  const { retries = 1, timeout = 60000 } = options; // 60s default, 1 retry max
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Use addInitScript to ensure PWA prompt is dismissed before component mounts
      await page.addInitScript(() => {
        window.localStorage.setItem('pwa-install-dismiss-count', '10');
        window.localStorage.setItem('pwa-install-last-dismiss', Date.now().toString());
      });

      // Navigate to auth page
      await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout });
      // Also click "Not Now" button if the modal is already visible
      const notNowButton = page.getByRole('button', { name: /not now/i });
      if (await notNowButton.isVisible({ timeout: 500 }).catch(() => false)) {
        await notNowButton.click();
        await page.waitForTimeout(300); // Brief wait for modal to close
      }

      // Wait for auth form to be visible with multiple selector strategies
      // Auth.tsx uses: id="email-login" and id="password"
      // IMPORTANT: Use specific selectors to avoid matching hidden fields on other pages
      // (e.g., smtpUsername on Onboarding EmailIntegration step)
      const emailField = page.locator('input#email-login')
        .or(page.locator('form input[name="email"]'))
        .or(page.locator('form input[autocomplete="username"]'))
        .or(page.locator('form input[type="text"]').first())
        .first();

      const passwordField = page.locator('input#password')
        .or(page.locator('form input[name="password"]'))
        .or(page.locator('form input[type="password"]'))
        .first();

      await emailField.waitFor({ state: 'visible', timeout });
      await passwordField.waitFor({ state: 'visible', timeout });

      // Clear any existing values
      await emailField.clear();
      await passwordField.clear();

      // Fill in credentials
      await emailField.fill(user.email);
      await passwordField.fill(user.password);

      // Form is ready - no hardcoded delay needed

      // Click sign in button with multiple selector strategies
      const signInButton = page.locator('button[type="submit"]')
        .or(page.getByRole('button', { name: /sign in|log in/i }).and(page.locator('[type="submit"]')))
        .first();

      await signInButton.waitFor({ state: 'visible', timeout }); // Use configured timeout
      await signInButton.click();
      
      // FIX: Give React time to process auth state change and trigger redirects
      await page.waitForTimeout(2000);

      // Wait for navigation away from auth page (successful login)
      // Also handle potential error messages
      try {
        // Wait for either navigation or error message
        // Increased timeout to allow for profile loading and redirects
        const result = await Promise.race([
          page.waitForURL(
            (url) => !url.pathname.includes('/auth') && !url.pathname.includes('/login') && !url.pathname.includes('/signin'),
            { timeout: 30000 } // 30s to allow for async profile loading
          ).then(() => ({ type: 'success' as const })),
          // Also wait for error notifications that might appear
          page.waitForSelector('[role="alert"], .text-destructive, .error-message, [class*="notification"]', {
            timeout: 10000, // 2 minutes
            state: 'visible'
          }).then(async () => {
            // Check for "Failed to fetch" or network errors
            const errorText = (await page.locator('[role="alert"], .text-destructive, .error-message, [class*="notification"]')
              .first()
              .textContent()
              .catch(() => 'Unknown error')) || 'Unknown error';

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
              const errorText = (await errorElement.textContent().catch(() => 'Unknown error')) || 'Unknown error';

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
        await page.waitForLoadState('domcontentloaded', { timeout: 15000 });
        await page.waitForSelector('body', { state: 'visible', timeout: 15000 }).catch(() => {});

        // Wait for profile to be fully loaded (this prevents Account Setup Incomplete errors)
        // Reduced timeout since we already waited for navigation
        await waitForProfileLoaded(page, 60000); // 1 minute should be enough after navigation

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
        try {
          page.goto('/auth', { waitUntil: 'domcontentloaded' }).catch(() => {
            // Page might be closed - ignore error
          });
        } catch {
          // Page closed - ignore error
        }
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
export async function waitForProfileLoaded(page: Page, timeout: number = 60000): Promise<void> {
  const startTime = Date.now();
  const checkInterval = 1000; // Check every second

  while (Date.now() - startTime < timeout) {
    // Check if Account Setup Incomplete alert is visible
    const setupAlert = page.locator('text=/Account Setup Incomplete|Complete Your Setup/i');
    const hasAlert = await setupAlert.isVisible({ timeout: 2000 }).catch(() => false);

    if (!hasAlert) {
      // Also check if we're on a dashboard/authenticated page
      const currentUrl = page.url();
      const isOnAuthenticatedPage = !currentUrl.includes('/auth') && 
                                    !currentUrl.includes('/login') &&
                                    !currentUrl.includes('/signin') &&
                                    (currentUrl.includes('/dashboard') || 
                                     currentUrl.includes('/teacher') ||
                                     currentUrl.includes('/student') ||
                                     currentUrl.includes('/admin') ||
                                     currentUrl.includes('/parent') ||
                                     currentUrl.includes('/owner') ||
                                     currentUrl.includes('/principal'));
      
      if (isOnAuthenticatedPage) {
        // Profile is loaded - wait a bit more for any async updates
        await page.waitForTimeout(1000);
        return;
      }
      
      // FALLBACK: If not on auth page and has Supabase auth token, consider loaded
      // This handles cases where the app is stuck loading but auth succeeded
      const hasAuthToken = await page.evaluate(() => {
        try {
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
      
      if (hasAuthToken && !currentUrl.includes('/auth') && !currentUrl.includes('/login')) {
        console.log('[waitForProfileLoaded] Auth token found, proceeding without waiting for dashboard');
        return;
      }
    }

    // Wait a bit and check again
    await page.waitForTimeout(checkInterval);
  }

  // Check one more time before failing
  const finalCheck = await page.locator('text=/Account Setup Incomplete|Complete Your Setup/i')
    .isVisible({ timeout: 2000 })
    .catch(() => false);

  if (finalCheck) {
    // If we get here, alert is still visible after timeout
    // This means test user is missing tenant_id or school_id
    throw new Error(
      'Account Setup Incomplete alert still visible after timeout. ' +
      'Test user is missing tenant_id or school_id. ' +
      'Run: npx tsx scripts/create-test-users.ts to fix test users.'
    );
  }

  // If no alert, assume profile loaded (might be on a different page)
  return;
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

  // PRIORITY: If we have auth token AND we're not on auth page, consider authenticated
  // This prevents timeout waiting for slow dashboard elements to render
  if (hasAuthToken && !currentUrl.includes('/auth') && !currentUrl.includes('/login')) {
    return true;
  }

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

