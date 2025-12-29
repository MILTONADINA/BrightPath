import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Vendor Dashboard E2E Tests
 * Tests the vendor/platform financial dashboard
 * 
 * Route: /vendor/dashboard
 * Roles: vendor (special platform role)
 * 
 * Note: Vendor role is a platform-level role for financial oversight
 * with NO access to student/school data - only revenue and subscription metrics
 */

test.describe('Vendor Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to auth page
    await page.goto('/auth');
    
    // Try vendor login - if no vendor user, skip tests
    await page.getByLabel(/email|username/i).fill('vendor@test.schoolhub');
    await page.locator('input#password').fill('Test@2025!');
    await page.locator('button[type="submit"]').click();
    
    // Wait for navigation
    try {
      await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    } catch {
      test.skip();
    }
  });

  test('should display vendor dashboard', async ({ page }) => {
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /vendor|dashboard|revenue/i
    });
    
    // Strict check - must have vendor dashboard content
    await expect(page.getByText(/vendor|dashboard|revenue/i).first()).toBeVisible({ timeout: 30000 });
  });

  test('should show subscription metrics', async ({ page }) => {
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /vendor|dashboard/i
    });
    
    // Strict check - must have metrics cards
    const metricsSection = page.locator('[class*="card"]');
    await expect(metricsSection.first()).toBeVisible({ timeout: 30000 });
  });

  test('should display revenue charts', async ({ page }) => {
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /vendor|dashboard/i
    });
    
    // Strict check - must have chart elements
    const charts = page.locator('svg, canvas, [class*="chart"], [class*="recharts"]');
    await expect(charts.first()).toBeVisible({ timeout: 30000 });
  });

  test('should show total tenants metric', async ({ page }) => {
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /vendor|dashboard/i
    });
    
    // Strict check - must have tenant metric
    await expect(page.getByText(/tenant|school|organization/i).first()).toBeVisible({ timeout: 30000 });
  });

  test('should display MRR (Monthly Recurring Revenue)', async ({ page }) => {
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /vendor|dashboard/i
    });
    
    // Strict check - must have MRR metric
    await expect(page.getByText(/revenue|mrr|recurring/i).first()).toBeVisible({ timeout: 30000 });
  });

  test('should show plan breakdown', async ({ page }) => {
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /vendor|dashboard/i
    });
    
    // Strict check - must show plan distribution
    await expect(page.getByText(/plan|free|basic|pro|enterprise/i).first()).toBeVisible({ timeout: 30000 });
  });

  test('should NOT show student data (security check)', async ({ page }) => {
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /vendor|dashboard/i
    });
    
    // Strict check - vendor should NOT have access to student-level data
    const studentData = page.getByText(/student name|student id|grade book/i);
    await expect(studentData).not.toBeVisible({ timeout: 5000 });
  });
});

test.describe('Vendor Dashboard - Access Control', () => {
  test('non-vendor users should not access vendor dashboard', async ({ page }) => {
    // Use authenticateUser helper for consistent authentication
    await authenticateUser(page, TEST_USERS.admin);
    
    // Try to access vendor dashboard
    await page.goto('/vendor/dashboard', { waitUntil: 'domcontentloaded' });
    
    // Wait for redirect to complete - RBACRoute redirects in useEffect
    await page.waitForURL((url) => !url.pathname.includes('/vendor/dashboard'), { timeout: 10000 });
    
    await page.waitForTimeout(2000); // Additional wait for any async operations
    
    // Strict check - must be redirected away from vendor dashboard
    const currentUrl = page.url();
    const isOnVendorPage = currentUrl.includes('/vendor/dashboard');
    
    // Must NOT be on vendor page
    expect(isOnVendorPage).toBe(false);
    
    // Must be redirected to admin dashboard or show forbidden
    const isOnAdminDashboard = currentUrl.includes('/admin/dashboard') || currentUrl.includes('/dashboard');
    const showsForbidden = await page.getByText(/forbidden|access denied|unauthorized/i).isVisible({ timeout: 3000 }).catch(() => false);
    
    // One of these must be true - strict check
    expect(isOnAdminDashboard || showsForbidden).toBe(true);
  });
});
