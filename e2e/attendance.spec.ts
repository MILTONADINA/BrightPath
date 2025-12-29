import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Attendance Management', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
    
    // Navigate to attendance page
    await page.goto('/teacher/attendance', { waitUntil: 'domcontentloaded' });
    
    // Wait for page to load - strict check
    await waitForDataLoad(page, {
      heading: 'Attendance'
    });
  });

  test('should allow teacher to view attendance page', async ({ page }) => {
    // Must be on attendance page
    await expect(page).toHaveURL(/\/teacher\/attendance/);
    
    // Must have attendance heading
    await expect(page.getByRole('heading', { name: 'Attendance', exact: true })).toBeVisible({ timeout: 15000 });
    
    // Must have "Select Date and Class" section
    await expect(page.getByRole('heading', { name: 'Select Date and Class', exact: true })).toBeVisible({ timeout: 10000 });
    
    // Must have date input
    const dateInput = page.getByLabel(/date/i).or(page.locator('input[type="date"]')).first();
    await expect(dateInput).toBeVisible({ timeout: 5000 });
    
    // Date input must be enabled
    await expect(dateInput).toBeEnabled();
  });

  test('should display class selector when teacher has classes', async ({ page }) => {
    // Look for class selector
    const classSelector = page.locator('button[role="combobox"]').filter({ hasText: /select class/i }).or(
      page.locator('select').filter({ hasText: /class/i })
    ).first();
    
    const hasSelector = await classSelector.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasSelector) {
      // Selector must be visible and enabled
      await expect(classSelector).toBeVisible();
      await expect(classSelector).toBeEnabled();
      
      // Click to open dropdown
      await classSelector.click();
      
      // Dropdown must open
      await expect(page.locator('[role="listbox"], [role="option"]').first()).toBeVisible({ timeout: 3000 });
    } else {
      // If no selector, must show empty state
      const emptyState = page.getByText(/no classes|no classes assigned/i);
      await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should allow selecting date for attendance', async ({ page }) => {
    // Get date input
    const dateInput = page.getByLabel(/date/i).or(page.locator('input[type="date"]')).first();
    await expect(dateInput).toBeVisible();
    
    // Set today's date
    const today = new Date().toISOString().split('T')[0];
    await dateInput.fill(today);
    
    // Verify date is set
    const dateValue = await dateInput.inputValue();
    expect(dateValue).toBe(today);
  });

  test('should display attendance table when class and date selected', async ({ page }) => {
    // Select date
    const dateInput = page.getByLabel(/date/i).or(page.locator('input[type="date"]')).first();
    await dateInput.fill(new Date().toISOString().split('T')[0]);
    
    // Try to select a class if selector exists
    const classSelector = page.locator('button[role="combobox"]').filter({ hasText: /select class/i }).first();
    const hasSelector = await classSelector.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasSelector) {
      await classSelector.click();
      await page.waitForTimeout(500);
      
      // Select first class option
      const firstOption = page.locator('[role="option"]').first();
      const hasOption = await firstOption.isVisible({ timeout: 3000 }).catch(() => false);
      
      if (hasOption) {
        await firstOption.click();
        await page.waitForTimeout(1000);
        
        // Must show attendance table or student list
        const attendanceTable = page.locator('table').filter({ hasText: /student|attendance/i });
        const studentList = page.locator('[role="list"], [role="table"]').filter({ hasText: /student/i });
        
        const hasTable = await attendanceTable.isVisible({ timeout: 5000 }).catch(() => false);
        const hasList = await studentList.isVisible({ timeout: 5000 }).catch(() => false);
        
        // One must be visible
        expect(hasTable || hasList).toBe(true);
      }
    }
  });
});
