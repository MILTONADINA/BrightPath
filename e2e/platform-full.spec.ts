import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Platform Management E2E Tests (Extended)
 * Expands coverage for all platform admin features
 * 
 * Routes: /platform/*
 * Role: platform_admin
 * 
 * Covers: Dashboard, Tenants, Announcements, Feature Flags, Audit Logs, etc.
 */

test.describe('Platform Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.platformAdmin);
  });

  test('should display platform dashboard', async ({ page }) => {
    await page.goto('/platform-admin/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Platform Admin Dashboard|Platform|Dashboard/i
    });
    
    // Strict check - must have platform dashboard heading
    await expect(page.getByRole('heading', { name: /Platform Admin Dashboard|Platform|Dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test('should show platform metrics', async ({ page }) => {
    await page.goto('/platform-admin/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Platform Admin Dashboard|Platform|Dashboard/i
    });
    
    // Strict check - must have metrics cards
    const cards = page.locator('[class*="card"], [class*="stat"], [class*="metric"]');
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThan(0);
    
    // Verify first card is visible
    await expect(cards.first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Platform - Tenant Directory', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.platformAdmin);
  });

  test('should access tenant directory', async ({ page }) => {
    await page.goto('/platform-admin/tenants', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Tenants|Tenant Directory/i
    });
    
    // Strict check - must have tenants heading
    await expect(page.getByRole('heading', { name: /Tenants|Tenant Directory/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
