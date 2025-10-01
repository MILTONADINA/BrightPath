import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test('should load dashboard page', async ({ page }) => {
    await page.goto('/dashboard');

    // Check for main dashboard elements
    await expect(page.locator('h1')).toContainText('Dashboard');
  });

  test('should display stats cards', async ({ page }) => {
    await page.goto('/dashboard');

    // Wait for stats to load
    await page.waitForSelector('[data-testid="stat-card"]', { timeout: 5000 });

    // Should have multiple stat cards
    const statCards = await page.locator('[data-testid="stat-card"]').count();
    expect(statCards).toBeGreaterThan(0);
  });

  test('should display recent activity', async ({ page }) => {
    await page.goto('/dashboard');

    // Check for activity feed
    await expect(page.locator('text=Recent Activity')).toBeVisible();
  });

  test('should display quick actions', async ({ page }) => {
    await page.goto('/dashboard');

    // Check for quick actions
    await expect(page.locator('text=Quick Actions')).toBeVisible();
  });
});
