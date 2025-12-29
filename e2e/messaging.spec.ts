import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Messaging E2E Tests
 * Tests the messaging/communication functionality
 * 
 * Route: /messaging, /admin/messaging
 * Roles: admin, teacher, parent
 */

test.describe('Messaging', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access messaging page', async ({ page }) => {
    await page.goto('/messaging/conversations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Message|Conversation|Inbox/i
    });
    
    // Strict check - must be on messaging route
    await expect(page).toHaveURL(/\/messaging/);
    
    // Strict check - must have messaging heading
    await expect(page.getByRole('heading', { name: /Message|Conversation|Inbox/i }).first()).toBeVisible({ timeout: 30000 });
  });

  test('should display message list or inbox', async ({ page }) => {
    await page.goto('/messaging/conversations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Message|Conversation|Inbox/i
    });
    
    // Must have either message area, table, or empty state - strict check
    const messageArea = page.locator('[class*="message"], [class*="inbox"], [class*="list"], [class*="conversation"]').first();
    const hasTable = page.locator('table').first();
    const emptyState = page.getByText(/no messages|no conversations|empty/i);
    
    const hasMessageArea = await messageArea.isVisible({ timeout: 30000 }).catch(() => false);
    const hasTableVisible = await hasTable.isVisible({ timeout: 5000 }).catch(() => false);
    const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasMessageArea || hasTableVisible || hasEmptyState).toBe(true);
    
    if (hasMessageArea) {
      await expect(messageArea).toBeVisible();
    } else if (hasTableVisible) {
      await expect(hasTable).toBeVisible();
    } else {
      await expect(emptyState.first()).toBeVisible();
    }
  });

  test('should have new message button', async ({ page }) => {
    await page.goto('/messaging/conversations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Message|Conversation|Inbox/i
    });
    
    // Strict check - New Message button must be visible
    const newMessageButton = page.getByRole('button', { name: /new message|compose|send message/i });
    await expect(newMessageButton.first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Messaging - Teacher Role', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
  });

  test('teacher should access messaging page', async ({ page }) => {
    await page.goto('/teacher/messages', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Message|Conversation|Inbox/i
    });
    
    // Strict check - must be on teacher messages route
    await expect(page).toHaveURL(/\/teacher\/messages/);
    
    // Strict check - must have messaging heading
    await expect(page.getByRole('heading', { name: /Message|Conversation|Inbox/i }).first()).toBeVisible({ timeout: 30000 });
  });
});

test.describe('Messaging - Parent Role', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.parent);
  });

  test('parent should access messaging page', async ({ page }) => {
    await page.goto('/parent/messages', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Message|Conversation|Inbox/i
    });
    
    // Strict check - must be on parent messages route
    await expect(page).toHaveURL(/\/parent\/messages/);
    
    // Strict check - must have messaging heading
    await expect(page.getByRole('heading', { name: /Message|Conversation|Inbox/i }).first()).toBeVisible({ timeout: 30000 });
  });
});
