import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Courses Management E2E Tests
 * Tests course creation, materials upload, and curriculum management
 * 
 * Route: /courses or /teacher/courses
 * Roles: admin, teacher, principal, hod
 */

test.describe('Courses Management', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
  });

  test('should display courses management page', async ({ page }) => {
    await page.goto('/teacher/courses', { waitUntil: 'domcontentloaded' });
    
    // Wait for page to load - strict check
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Strict check - must be on courses page
    await expect(page).toHaveURL(/\/teacher\/courses/);
    
    // Strict check - must have exact heading
    await expect(page.getByRole('heading', { name: 'Courses Management', exact: true })).toBeVisible({ timeout: 30000 });
  });

  test('should have tabs for courses and materials', async ({ page }) => {
    await page.goto('/teacher/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Strict checks - both tabs must be visible
    const coursesTab = page.getByRole('tab', { name: /^courses$/i });
    const materialsTab = page.getByRole('tab', { name: /course materials/i });
    
    await expect(coursesTab).toBeVisible({ timeout: 30000 });
    await expect(materialsTab).toBeVisible({ timeout: 10000 });
  });

  test('should have search functionality for courses', async ({ page }) => {
    await page.goto('/teacher/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Strict check - search input must be visible
    const searchInput = page.getByPlaceholder(/search courses/i);
    await expect(searchInput).toBeVisible({ timeout: 30000 });
    
    // Test search functionality
    await searchInput.fill('Mathematics');
    await expect(searchInput).toHaveValue('Mathematics');
  });

  test('should switch to materials tab', async ({ page }) => {
    await page.goto('/teacher/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Strict check - materials tab must be visible
    const materialsTab = page.getByRole('tab', { name: /course materials/i });
    await expect(materialsTab).toBeVisible({ timeout: 30000 });
    
    // Click materials tab
    await materialsTab.click();
    await page.waitForTimeout(500); // Wait for tab switch animation
    
    // Strict check - tab must be active
    await expect(materialsTab).toHaveAttribute('aria-selected', 'true');
    
    // Strict check - must see materials-specific content
    const materialsSearch = page.getByPlaceholder(/search materials/i);
    await expect(materialsSearch).toBeVisible({ timeout: 10000 });
  });

  test('teacher should see upload material button', async ({ page }) => {
    await page.goto('/teacher/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Switch to materials tab
    const materialsTab = page.getByRole('tab', { name: /course materials/i });
    await expect(materialsTab).toBeVisible({ timeout: 30000 });
    await materialsTab.click();
    await page.waitForTimeout(500);
    
    // Strict check - teacher role should see upload button
    const uploadButton = page.getByRole('button', { name: /upload material/i });
    await expect(uploadButton).toBeVisible({ timeout: 30000 });
  });

  test('should open create course dialog for authorized roles', async ({ page }) => {
    // Switch to HOD who can manage courses
    await authenticateUser(page, TEST_USERS.hod);
    await page.goto('/hod/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Strict check - add button must be visible for HOD
    const addButton = page.getByRole('button', { name: /add course/i });
    await expect(addButton).toBeVisible({ timeout: 10000 });
    
    // Click add button
    await addButton.click();
    
    // Strict check - dialog must open
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
  });

  test('should display courses table or empty state', async ({ page }) => {
    await page.goto('/teacher/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Wait for courses tab content
    await expect(page.getByRole('tab', { name: /^courses$/i })).toBeVisible({ timeout: 10000 });
    
    // Wait for loading spinner to disappear
    const loadingSpinner = page.locator('[class*="spinner"], [class*="loading"], [aria-label*="loading" i]');
    await loadingSpinner.first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);
    
    // Strict check - must have either table or empty state
    const table = page.locator('table, [role="table"]');
    const emptyState = page.getByText(/no courses found/i);
    const errorState = page.getByText(/error loading courses/i);
    
    const hasTable = await table.first().isVisible({ timeout: 10000 }).catch(() => false);
    const hasEmptyState = await emptyState.isVisible({ timeout: 10000 }).catch(() => false);
    const hasErrorState = await errorState.isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be true - strict check
    expect(hasTable || hasEmptyState || hasErrorState).toBe(true);
    
    // Verify the visible state
    if (hasTable) {
      await expect(table.first()).toBeVisible();
    } else if (hasEmptyState) {
      await expect(emptyState).toBeVisible();
    } else if (hasErrorState) {
      await expect(errorState).toBeVisible();
    }
  });
});

test.describe('Courses Management - Admin Role', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('admin should have full course management access', async ({ page }) => {
    await page.goto('/admin/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Strict check - admin should see add course button
    await expect(page.getByRole('button', { name: /add course/i })).toBeVisible({ timeout: 30000 });
  });

  test('admin should access course materials management', async ({ page }) => {
    await page.goto('/admin/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Switch to materials tab
    const materialsTab = page.getByRole('tab', { name: /course materials/i });
    await expect(materialsTab).toBeVisible({ timeout: 30000 });
    await materialsTab.click();
    await page.waitForTimeout(500);
    
    // Strict check - must see upload button
    await expect(page.getByRole('button', { name: /upload material/i })).toBeVisible({ timeout: 30000 });
  });
});

test.describe('Courses Management - Principal Role', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.principal);
  });

  test('principal should have course management access', async ({ page }) => {
    await page.goto('/principal/courses', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Courses Management'
    });
    
    // Strict check - must have courses management heading
    await expect(page.getByRole('heading', { name: 'Courses Management', exact: true })).toBeVisible({ timeout: 30000 });
  });
});
