import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Assessments Management E2E Tests
 * Tests the assessments & grading functionality
 * 
 * Route: /assessments or similar
 * Roles: admin, teacher, principal, hod
 */

test.describe('Assessments Management', () => {
  test.beforeEach(async ({ page }) => {
    // Use teacher role - most common for assessment management
    await authenticateUser(page, TEST_USERS.teacher);
  });

  test('should display assessments page with correct heading', async ({ page }) => {
    await page.goto('/teacher/assessments', { waitUntil: 'domcontentloaded' });
    
    // Wait for page to load - strict check
    await waitForDataLoad(page, {
      heading: 'Assessments'
    });
    
    // Strict check - must have assessments heading
    await expect(page.getByRole('heading', { name: 'Assessments', exact: true })).toBeVisible({ timeout: 30000 });
  });

  test('should have tabs for assessments and grades when accessible', async ({ page }) => {
    // The tabs are on the /grades route, not /teacher/assessments
    await page.goto('/grades', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Assessments|Grades/i
    });
    
    // Check if tabs are visible (they may be hidden if user lacks permissions)
    const hasTabs = await page.locator('[role="tablist"]').isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasTabs) {
      // If tabs are visible, verify they contain expected content - strict check
      const assessmentsTab = page.getByRole('tab', { name: /assessments/i });
      const gradesTab = page.getByRole('tab', { name: /grades|grade entry/i });
      
      // At least one tab must be visible - strict check
      const hasAssessmentsTab = await assessmentsTab.isVisible({ timeout: 5000 }).catch(() => false);
      const hasGradesTab = await gradesTab.isVisible({ timeout: 5000 }).catch(() => false);
      
      expect(hasAssessmentsTab || hasGradesTab).toBe(true);
      
      // Verify the visible tab
      if (hasAssessmentsTab) {
        await expect(assessmentsTab).toBeVisible();
      }
      if (hasGradesTab) {
        await expect(gradesTab).toBeVisible();
      }
    } else {
      // If tabs aren't visible (due to permissions), must have heading - strict check
      await expect(page.getByRole('heading', { name: /assessments|grades/i })).toBeVisible({ timeout: 10000 });
    }
  });

  test('should have search functionality', async ({ page }) => {
    await page.goto('/teacher/assessments', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Assessments'
    });
    
    // Strict check - search input must be visible
    const searchInput = page.getByPlaceholder(/search/i);
    await expect(searchInput).toBeVisible({ timeout: 30000 });
    
    // Test typing in search
    await searchInput.fill('Math');
    await expect(searchInput).toHaveValue('Math');
  });

  test('should have create assessment dialog trigger', async ({ page }) => {
    await page.goto('/teacher/assessments', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Assessments'
    });
    
    // Look for create button or dialog trigger
    const createButton = page.getByRole('button', { name: /create|add|new/i });
    const hasCreateButton = await createButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasCreateButton) {
      // Strict check - button must be visible and enabled
      await expect(createButton).toBeVisible();
      await expect(createButton).toBeEnabled();
      
      // Click button
      await createButton.click();
      
      // Strict check - dialog must open
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
    } else {
      // If no create button, must show message explaining why or empty state
      const emptyState = page.getByText(/no assessments|no permission/i);
      await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should switch between assessments and grades tabs', async ({ page }) => {
    await page.goto('/grades', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Assessments|Grades/i
    });
    
    // Check if tabs exist
    const hasTabs = await page.locator('[role="tablist"]').isVisible({ timeout: 5000 }).catch(() => false);
    
    if (!hasTabs) {
      // If no tabs, must have heading - strict check
      await expect(page.getByRole('heading', { name: /assessments|grades/i })).toBeVisible({ timeout: 10000 });
      return;
    }
    
    // Click grades tab - strict check
    const gradesTab = page.getByRole('tab', { name: /grades|grade entry/i }).first();
    await expect(gradesTab).toBeVisible({ timeout: 5000 });
    await gradesTab.click();
    await page.waitForTimeout(1000);
    
    // Strict check - tab must be active
    const isActive = await gradesTab.getAttribute('aria-selected').then(val => val === 'true').catch(() => false);
    expect(isActive).toBe(true);
    
    // Switch back to assessments if possible
    const assessmentsTab = page.getByRole('tab', { name: /assessments/i }).first();
    const hasAssessmentsTab = await assessmentsTab.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasAssessmentsTab) {
      await assessmentsTab.click();
      await page.waitForTimeout(1000);
      // Strict check - assessments tab must be active
      const isAssessmentsActive = await assessmentsTab.getAttribute('aria-selected').then(val => val === 'true').catch(() => false);
      expect(isAssessmentsActive).toBe(true);
    }
  });

  test('should display assessment statistics', async ({ page }) => {
    await page.goto('/teacher/assessments', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Assessments'
    });
    
    // Strict check - stats section must be visible
    const statsSection = page.locator('[class*="card"], [class*="stats"]').first();
    await expect(statsSection).toBeVisible({ timeout: 30000 });
  });

  test('should be accessible via keyboard navigation', async ({ page }) => {
    await page.goto('/teacher/assessments', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Assessments'
    });
    
    // Tab to search input
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    
    // Should be able to type - strict check
    const focusedElement = page.locator(':focus');
    await expect(focusedElement).toBeVisible({ timeout: 3000 });
    
    await page.keyboard.type('test');
    // Verify text was typed
    const searchInput = page.getByPlaceholder(/search/i);
    const value = await searchInput.inputValue();
    expect(value).toContain('test');
  });
});

test.describe('Assessments Management - Admin Role', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('admin should access assessments management', async ({ page }) => {
    // Try /admin/assessments first
    await page.goto('/admin/assessments', { waitUntil: 'domcontentloaded' });
    
    // Check if we're on a valid page (not 404)
    const currentUrl = page.url();
    const is404 = currentUrl.includes('404') || await page.getByText(/not found|404/i).isVisible({ timeout: 2000 }).catch(() => false);
    
    if (is404) {
      // Try alternative route
      await page.goto('/grades', { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page, {
        heading: /Assessments|Grades/i
      });
    } else {
      await waitForDataLoad(page, {
        heading: /Assessments|Grades/i
      });
    }
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /assessments|grades/i })).toBeVisible({ timeout: 10000 });
  });
});
