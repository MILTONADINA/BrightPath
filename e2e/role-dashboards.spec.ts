import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForPageReady } from './helpers/test-utils';

/**
 * Role Dashboard Tests
 *
 * These tests verify that role-specific dashboards load correctly.
 * Each test authenticates with the appropriate role and verifies dashboard access.
 */

test.describe('Role Dashboards', () => {
  test('should redirect to appropriate dashboard based on role', async ({ page }) => {
    // Authenticate as admin
    await authenticateUser(page, TEST_USERS.admin);

    // Navigate to root - should redirect based on role
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should be on a dashboard (not auth page)
    const isDashboard = page.url().includes('/dashboard') || page.url().includes('/owner') ||
                       page.url().includes('/principal') || page.url().includes('/admin') ||
                       page.url().includes('/teacher') || page.url().includes('/finance') ||
                       page.url().includes('/parent') || page.url().includes('/student');

    expect(isDashboard).toBeTruthy();
  });

  test('should load owner dashboard route', async ({ page }) => {
    // Authenticate as owner
    await authenticateUser(page, TEST_USERS.owner);

    await page.goto('/owner/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should show dashboard (not redirect to auth)
    await expect(page).not.toHaveURL(/.*auth/, { timeout: 10000});
    const heading = page.getByRole('heading', { name: /dashboard|overview|welcome/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});
  });

  test('should load principal dashboard route', async ({ page }) => {
    // Authenticate as principal
    await authenticateUser(page, TEST_USERS.principal);

    await page.goto('/principal/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should show dashboard (not redirect to auth)
    await expect(page).not.toHaveURL(/.*auth/, { timeout: 10000});
    const heading = page.getByRole('heading', { name: /dashboard|principal|overview/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});
  });

  test('should load admin dashboard route', async ({ page }) => {
    // Authenticate as admin
    await authenticateUser(page, TEST_USERS.admin);

    await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should show dashboard (not redirect to auth)
    await expect(page).not.toHaveURL(/.*auth/, { timeout: 10000});
    const heading = page.getByRole('heading', { name: /dashboard|admin|overview/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});
  });

  test('should load teacher home route', async ({ page }) => {
    // Authenticate as teacher
    await authenticateUser(page, TEST_USERS.teacher);

    await page.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should show dashboard (not redirect to auth)
    await expect(page).not.toHaveURL(/.*auth/, { timeout: 10000});
    const heading = page.getByRole('heading', { name: /teacher|home|dashboard/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});
  });

  test('should load finance dashboard route', async ({ page }) => {
    // Authenticate as finance officer
    await authenticateUser(page, TEST_USERS.finance);

    await page.goto('/finance/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should show dashboard (not redirect to auth)
    await expect(page).not.toHaveURL(/.*auth/, { timeout: 10000});
    const heading = page.getByRole('heading', { name: /finance|dashboard|overview/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});
  });

  test('should load parent home route', async ({ page }) => {
    // Authenticate as parent
    await authenticateUser(page, TEST_USERS.parent);

    await page.goto('/parent/home', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should show dashboard (not redirect to auth)
    await expect(page).not.toHaveURL(/.*auth/, { timeout: 10000});
    const heading = page.getByRole('heading', { name: /parent|home|dashboard/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});
  });

  test('should load student home route', async ({ page }) => {
    // Authenticate as student
    await authenticateUser(page, TEST_USERS.student);

    await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Should show dashboard (not redirect to auth)
    await expect(page).not.toHaveURL(/.*auth/, { timeout: 10000});
    const heading = page.getByRole('heading', { name: /student|home|dashboard/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});
  });
});


