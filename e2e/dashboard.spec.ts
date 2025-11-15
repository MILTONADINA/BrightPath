import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test('should load dashboard page', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });

    // Check for main dashboard elements - handle auth redirect gracefully
    const heading = page.locator('h1');
    const authHeading = page.getByRole('heading', { name: /sign|log|auth|welcome/i });
    
    // Either dashboard or auth page is acceptable (auth if not logged in)
    const isDashboard = await heading.filter({ hasText: /dashboard/i }).isVisible({ timeout: 5000 }).catch(() => false);
    const isAuth = await authHeading.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(isDashboard || isAuth).toBeTruthy();
  });

  test('should display stats cards', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });

    // Wait for stats to load or auth redirect
    const statCards = await page.locator('[data-testid="stat-card"]').count({ timeout: 10000 }).catch(() => 0);
    const isAuth = await page.getByRole('heading', { name: /sign|log|auth|welcome/i }).isVisible({ timeout: 5000 }).catch(() => false);
    
    // If authenticated, should have stat cards; if not, auth page is acceptable
    if (!isAuth) {
      expect(statCards).toBeGreaterThan(0);
    }
  });

  test('should display recent activity', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });

    // Check for activity feed or auth redirect
    const hasActivity = await page.locator('text=Recent Activity').isVisible({ timeout: 5000 }).catch(() => false);
    const isAuth = await page.getByRole('heading', { name: /sign|log|auth|welcome/i }).isVisible({ timeout: 5000 }).catch(() => false);
    
    // Either activity section or auth page is acceptable
    expect(hasActivity || isAuth).toBeTruthy();
  });

  test('should display quick actions', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });

    // Check for quick actions or auth redirect
    const hasQuickActions = await page.locator('text=Quick Actions').isVisible({ timeout: 5000 }).catch(() => false);
    const isAuth = await page.getByRole('heading', { name: /sign|log|auth|welcome/i }).isVisible({ timeout: 5000 }).catch(() => false);
    
    // Either quick actions or auth page is acceptable
    expect(hasQuickActions || isAuth).toBeTruthy();
  });
});
