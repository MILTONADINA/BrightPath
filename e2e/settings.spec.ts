import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Settings E2E Tests
 * Tests all settings pages: AI, Admission Numbers, Contracts, Sessions, Subscriptions
 * 
 * Route: /settings/*
 * Roles: admin, owner, platform_admin
 */

test.describe('Settings - General', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access settings page', async ({ page }) => {
    await page.goto('/admin/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });
    
    // Strict check - must have settings heading
    await expect(page.getByRole('heading', { name: /Settings|Configuration/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test('should have settings navigation or tabs', async ({ page }) => {
    await page.goto('/admin/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });
    
    // Strict check - must have navigation or tabs
    const settingsNav = page.locator('nav, [role="navigation"], [role="tablist"], [class*="tabs"]').first();
    await expect(settingsNav).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Settings - AI Settings', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access AI settings page', async ({ page }) => {
    await page.goto('/admin/settings/ai', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /AI|Artificial Intelligence/i
    });
    
    // Strict check - must have AI settings heading
    await expect(page.getByRole('heading', { name: /AI|Artificial Intelligence/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Settings - Admission Numbers', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access admission numbers settings', async ({ page }) => {
    await page.goto('/admin/settings/admission-numbers', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Admission Numbers|Admission/i
    });
    
    // Strict check - must have admission numbers heading
    await expect(page.getByRole('heading', { name: /Admission Numbers|Admission/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Settings - Sessions', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access sessions settings', async ({ page }) => {
    await page.goto('/settings/sessions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Sessions|Session/i
    });
    
    // Strict check - must have sessions heading
    await expect(page.getByRole('heading', { name: /Sessions|Session/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Settings - Subscription', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.owner);
  });

  test('owner should access subscription settings', async ({ page }) => {
    await page.goto('/owner/settings/subscription', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Subscription|Plan|Billing/i
    });
    
    // Strict check - must have subscription heading
    await expect(page.getByRole('heading', { name: /Subscription|Plan|Billing/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Settings - Contracts', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access contracts settings', async ({ page }) => {
    await page.goto('/admin/settings/contracts', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Contracts|Contract/i
    });
    
    // Strict check - must have contracts heading
    await expect(page.getByRole('heading', { name: /Contracts|Contract/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Settings - Owner', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.owner);
  });

  test('owner should access settings', async ({ page }) => {
    await page.goto('/owner/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });
    
    // Strict check - must have settings heading
    await expect(page.getByRole('heading', { name: /Settings|Configuration/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Settings - Platform Admin', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.platformAdmin);
  });

  test('platform admin should access settings', async ({ page }) => {
    await page.goto('/platform-admin/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });
    
    // Strict check - must have settings heading
    await expect(page.getByRole('heading', { name: /Settings|Configuration/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
