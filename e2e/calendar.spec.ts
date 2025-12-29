import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Calendar E2E Tests
 * Tests calendar event management through the frontend
 * 
 * Uses backend API for calendar events
 */

test.describe('Calendar Events', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should view calendar page', async ({ page }) => {
    await page.goto('/calendar', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'School Calendar'
    });
    
    // Strict check - must have School Calendar heading
    await expect(page.getByRole('heading', { name: 'School Calendar', exact: true })).toBeVisible({ timeout: 15000 });
    
    // Strict check - calendar UI must be present
    const calendar = page.locator('[role="grid"]').or(page.locator('[class*="calendar"]'));
    await expect(calendar.first()).toBeVisible({ timeout: 10000 });
  });

  test('should open create event dialog', async ({ page }) => {
    await page.goto('/calendar', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'School Calendar'
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: 'School Calendar', exact: true })).toBeVisible({ timeout: 15000 });
    
    // Strict check - Add Event button must be visible
    const addButton = page.getByRole('button', { name: /add event/i });
    await expect(addButton).toBeVisible({ timeout: 10000 });
    
    // Click add button
    await addButton.click();
    
    // Strict check - dialog must open
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
    
    // Strict check - form fields must be visible
    await expect(page.getByLabel(/title/i)).toBeVisible({ timeout: 10000 });
  });

  test('should display calendar events', async ({ page }) => {
    await page.goto('/calendar', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'School Calendar'
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: 'School Calendar', exact: true })).toBeVisible({ timeout: 15000 });
    
    // Strict check - calendar must be visible
    const calendar = page.locator('[role="grid"]').or(page.locator('[class*="calendar"]'));
    await expect(calendar.first()).toBeVisible({ timeout: 10000 });
    
    // Must have either events or empty state - strict check
    const hasEvents = await page.locator('[class*="event"]').first().isVisible({ timeout: 5000 }).catch(() => false);
    const hasEventList = await page.getByText(/event/i).first().isVisible({ timeout: 5000 }).catch(() => false);
    const emptyState = page.getByText(/no events|no calendar events/i);
    
    // Calendar must be visible
    await expect(calendar.first()).toBeVisible();
    
    // If no events, must show empty state
    if (!hasEvents && !hasEventList) {
      const hasEmpty = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
      expect(hasEmpty).toBe(true);
      if (hasEmpty) {
        await expect(emptyState.first()).toBeVisible();
      }
    }
  });

  test('should navigate between months', async ({ page }) => {
    await page.goto('/calendar', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'School Calendar'
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: 'School Calendar', exact: true })).toBeVisible({ timeout: 15000 });
    
    // Strict check - calendar must be visible
    const calendar = page.locator('[role="grid"]').or(page.locator('[class*="calendar"]'));
    await expect(calendar.first()).toBeVisible({ timeout: 10000 });
    
    // Look for month navigation buttons
    const nextButton = page.getByRole('button', { name: /next|>|chevron.right/i });
    const prevButton = page.getByRole('button', { name: /previous|<|chevron.left/i });
    
    const hasNext = await nextButton.isVisible({ timeout: 5000 }).catch(() => false);
    const hasPrev = await prevButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    // At least one navigation button must exist
    expect(hasNext || hasPrev).toBe(true);
    
    if (hasNext) {
      await nextButton.click();
      await page.waitForTimeout(1000);
      // Strict check - calendar must still be visible after navigation
      await expect(calendar.first()).toBeVisible();
    }
    
    if (hasPrev) {
      await prevButton.click();
      await page.waitForTimeout(1000);
      // Strict check - calendar must still be visible after navigation
      await expect(calendar.first()).toBeVisible();
    }
  });
});

test.describe('Calendar Events - Admin Role', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('admin should be able to create calendar event', async ({ page }) => {
    await page.goto('/calendar', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'School Calendar'
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: 'School Calendar', exact: true })).toBeVisible({ timeout: 15000 });
    
    // Strict check - Admin should have Add Event button
    const addButton = page.getByRole('button', { name: /add event/i });
    await expect(addButton).toBeVisible({ timeout: 10000 });
    
    // Click add button
    await addButton.click();
    
    // Strict check - dialog must open
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
    
    // Strict check - form fields must be visible
    const titleField = page.getByLabel(/title/i);
    await expect(titleField).toBeVisible({ timeout: 10000 });
    
    // Fill in event details
    await titleField.fill('Test Event');
    await expect(titleField).toHaveValue('Test Event');
    
    // Check if date fields exist
    const startDateField = page.getByLabel(/start date|start/i);
    const hasStartDate = await startDateField.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasStartDate) {
      await expect(startDateField).toBeVisible();
    }
  });
});
