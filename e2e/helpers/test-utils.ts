/**
 * Test Utilities for E2E Tests
 *
 * Provides common utilities for E2E tests to improve reliability and reduce duplication.
 */

import { Page, expect } from '@playwright/test';

/**
 * Wait for element to be visible with retry logic
 */
export async function waitForElement(
  page: Page,
  selector: string | ReturnType<Page['locator']>,
  options: { timeout?: number; retries?: number } = {}
): Promise<void> {
  const { timeout = 10000, retries = 2 } = options; // 2 minutes default for slow hardware
  const locator = typeof selector === 'string' ? page.locator(selector) : selector;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      await locator.waitFor({ state: 'visible', timeout });
      return;
    } catch (error) {
      if (attempt === retries) {
        throw error;
      }
      await page.waitForTimeout(500);
    }
  }
}

/**
 * Wait for page to be ready (safe alternative to networkidle)
 * NOTE: networkidle can hang if there are continuous requests (polling, websockets, etc.)
 * This function uses a safer approach that doesn't wait for networkidle
 */
export async function waitForNetworkIdle(
  page: Page,
  options: { timeout?: number; fallback?: boolean } = {}
): Promise<void> {
  const { timeout = 10000 } = options; // 2 minutes default for slow hardware

  // Use domcontentloaded instead of networkidle to avoid hanging
  // networkidle can hang indefinitely if there are continuous requests
  await page.waitForLoadState('domcontentloaded', { timeout });
  await page.waitForSelector('body', { state: 'visible', timeout: 10000 }).catch(() => {}); // 2 minutes
  // Small wait for any immediate async operations
  await page.waitForTimeout(500);
}

/**
 * Safe page load wait - replaces waitForLoadState('networkidle')
 * Use this instead of networkidle to prevent worker teardown timeouts
 */
export async function waitForPageReady(page: Page, options: { timeout?: number } = {}): Promise<void> {
  const { timeout = 10000 } = options; // 2 minutes default for slow hardware
  await page.waitForLoadState('domcontentloaded', { timeout });
  await page.waitForSelector('body', { state: 'visible', timeout: 10000 }).catch(() => {}); // 2 minutes
  await page.waitForTimeout(300); // Brief wait for any immediate async operations
}

/**
 * Wait for page content to load by checking for loading spinners/text
 * This is useful for pages that use React Query or other async data loading
 */
export async function waitForContentLoaded(page: Page, options: { timeout?: number } = {}): Promise<void> {
  const { timeout = 10000 } = options; // 2 minutes default for slow hardware

  // Wait for "Loading..." status elements to disappear
  try {
    await page.waitForFunction(
      () => {
        const loadingElements = Array.from(document.querySelectorAll('*')).filter(el => {
          const text = el.textContent || '';
          const role = el.getAttribute('role');
          return text.includes('Loading...') && role === 'status';
        });
        return loadingElements.length === 0;
      },
      { timeout }
    );
  } catch (error) {
    // If loading check fails, continue anyway - page might have loaded
    // This is non-fatal as some pages might not show loading indicators
  }

  // Additional small wait for React to finish rendering
  await page.waitForTimeout(300);
}

/**
 * Fill form field with retry logic
 */
export async function fillField(
  page: Page,
  field: ReturnType<Page['locator']>,
  value: string,
  options: { clear?: boolean; retries?: number } = {}
): Promise<void> {
  const { clear = true, retries = 2 } = options;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      await field.waitFor({ state: 'visible', timeout: 10000 }); // 2 minutes
      if (clear) {
        await field.clear();
      }
      await field.fill(value);

      // Verify value was set
      const actualValue = await field.inputValue();
      if (actualValue === value) {
        return;
      }

      if (attempt === retries) {
        throw new Error(`Failed to set field value. Expected: ${value}, Got: ${actualValue}`);
      }
    } catch (error) {
      if (attempt === retries) {
        throw error;
      }
      await page.waitForTimeout(200);
    }
  }
}

/**
 * Click button with retry logic
 */
export async function clickButton(
  page: Page,
  button: ReturnType<Page['locator']>,
  options: { timeout?: number; retries?: number } = {}
): Promise<void> {
  const { timeout = 10000, retries = 2 } = options; // 2 minutes default for slow hardware

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      await button.waitFor({ state: 'visible', timeout });
      await button.waitFor({ state: 'attached', timeout });

      // Check if element is still attached before scrolling
      const isAttached = await button.evaluate((el) => el.isConnected).catch(() => false);
      if (!isAttached) {
        // Element was detached, wait a bit and re-check
        await page.waitForTimeout(500);
        await button.waitFor({ state: 'visible', timeout });
        await button.waitFor({ state: 'attached', timeout });
      }

      // Scroll into view if needed - catch detachment errors
      try {
        await button.scrollIntoViewIfNeeded();
      } catch (scrollError: any) {
        // If element is detached during scroll, wait and retry
        if (scrollError.message?.includes('not attached') || scrollError.message?.includes('detached')) {
          await page.waitForTimeout(500);
          await button.waitFor({ state: 'visible', timeout });
          await button.waitFor({ state: 'attached', timeout });
          await button.scrollIntoViewIfNeeded();
        } else {
          throw scrollError;
        }
      }

      // Wait for button to be enabled
      await button.waitFor({ state: 'visible', timeout: 10000 });

      await button.click({ timeout });
      return;
    } catch (error) {
      if (attempt === retries) {
        throw error;
      }
      await page.waitForTimeout(500);
    }
  }
}

/**
 * Wait for URL to match pattern with timeout
 */
export async function waitForURLMatch(
  page: Page,
  pattern: RegExp | ((url: URL) => boolean),
  options: { timeout?: number } = {}
): Promise<void> {
  const { timeout = 10000 } = options; // 2 minutes default for slow hardware
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    const currentUrl = new URL(page.url());
    const matches = typeof pattern === 'function'
      ? pattern(currentUrl)
      : pattern.test(currentUrl.pathname);

    if (matches) {
      return;
    }

    await page.waitForTimeout(100);
  }

  throw new Error(`URL did not match pattern within ${timeout}ms. Current URL: ${page.url()}`);
}

/**
 * Take a screenshot with consistent naming
 */
export async function takeScreenshot(
  page: Page,
  name: string,
  options: { fullPage?: boolean } = {}
): Promise<void> {
  const { fullPage = false } = options;
  await page.screenshot({
    path: `test-results/screenshots/${name}-${Date.now()}.png`,
    fullPage,
  });
}

/**
 * Check for console errors
 */
export async function checkConsoleErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  return errors;
}

/**
 * Wait for no network errors
 */
export async function waitForNoNetworkErrors(
  page: Page,
  options: { timeout?: number } = {}
): Promise<void> {
  const { timeout = 10000 } = options; // 2 minutes default for slow hardware
  const startTime = Date.now();
  const failedRequests: string[] = [];

  page.on('response', (response) => {
    if (response.status() >= 400) {
      failedRequests.push(`${response.url()} - ${response.status()}`);
    }
  });

  await page.waitForTimeout(timeout);

  if (failedRequests.length > 0 && Date.now() - startTime >= timeout) {
    // Only throw if we waited the full timeout and there are errors
    throw new Error(`Network errors detected: ${failedRequests.join(', ')}`);
  }
}

/**
 * Stabilize page for visual regression tests
 * Forces all dynamic content to a stable state
 */
export async function stabilizePageForScreenshot(page: Page): Promise<void> {
  // Wait for initial load
  try {
    await page.waitForLoadState('networkidle', { timeout: 10000 }); // 2 minutes
  } catch {
    // Fallback if networkidle times out
    await page.waitForLoadState('domcontentloaded', { timeout: 10000 }); // 2 minutes
  }

  // Wait for body to be visible
  await page.waitForSelector('body', { state: 'visible', timeout: 10000 }); // 2 minutes

  // Scroll to top to reset scroll position
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);

  // Scroll through the page to trigger all Intersection Observers
  await page.evaluate(async () => {
    const scrollHeight = document.documentElement.scrollHeight;
    const viewportHeight = window.innerHeight;
    const scrollSteps = Math.ceil(scrollHeight / viewportHeight);

    for (let i = 0; i <= scrollSteps; i++) {
      window.scrollTo(0, i * viewportHeight);
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Scroll back to top
    window.scrollTo(0, 0);
    await new Promise(resolve => setTimeout(resolve, 200));
  });

  // Force all elements to their final visible state
  await page.evaluate(() => {
    // Remove all opacity-0 classes (from fade-in animations)
    document.querySelectorAll('.opacity-0').forEach(el => {
      el.classList.remove('opacity-0');
      (el as HTMLElement).style.opacity = '1';
    });

    // Force all Intersection Observer callbacks to fire by making all elements visible
    const allElements = document.querySelectorAll('*');
    allElements.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 100) {
        // Element is in or near viewport, ensure it's visible
        (el as HTMLElement).style.opacity = '1';
        (el as HTMLElement).style.visibility = 'visible';
      }
    });

    // Wait for any pending React state updates
    return new Promise(resolve => {
      // Use requestAnimationFrame to wait for next render cycle
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve);
        });
      });
    });
  });

  // Wait for images and fonts to fully load
  await page.evaluate(() => {
    return Promise.all([
      ...Array.from(document.images).map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve; // Continue even if image fails
          setTimeout(resolve, 2000); // Timeout after 2s
        });
      }),
      document.fonts.ready
    ]);
  }).catch(() => {}); // Ignore errors

  // Final wait for any remaining animations/transitions
  await page.waitForTimeout(1000);

  // Verify page is stable by checking scroll position doesn't change
  const scrollPosition = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(500);
  const scrollPositionAfter = await page.evaluate(() => window.scrollY);

  if (scrollPosition !== scrollPositionAfter) {
    // Page is still scrolling, wait more
    await page.waitForTimeout(1000);
  }
}

/**
 * Check if user has completed onboarding and handle accordingly
 * Returns true if onboarding is accessible, false if already completed
 */
export async function checkOnboardingAccess(page: Page): Promise<boolean> {
  const currentUrl = page.url();
  
  // If already on onboarding page, it's accessible
  if (currentUrl.includes('/onboarding')) {
    return true;
  }
  
  // Try to navigate to onboarding
  await page.goto('/onboarding/school-admin', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('domcontentloaded');
  
  // Check if we're still on onboarding or redirected
  const newUrl = page.url();
  if (newUrl.includes('/onboarding')) {
    return true;
  }
  
  // If redirected away, onboarding is likely complete
  return false;
}

/**
 * Navigate to onboarding step, handling completed onboarding gracefully
 */
export async function navigateToOnboardingStep(
  page: Page,
  stepName?: string
): Promise<boolean> {
  const onboardingUrl = stepName 
    ? `/onboarding/school-admin?step=${stepName}`
    : '/onboarding/school-admin';
  
  await page.goto(onboardingUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('domcontentloaded');
  
  // Check if we're on onboarding page
  const currentUrl = page.url();
  return currentUrl.includes('/onboarding');
}

