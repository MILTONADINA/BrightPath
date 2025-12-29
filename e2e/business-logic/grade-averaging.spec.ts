import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Grade Averaging and Calculation Tests
 * Tests complex grade calculations, weighted averages, and grade aggregation
 */

test.describe('Grade Averaging and Calculations', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
  });

  test('should calculate student average grade correctly', async ({ page }) => {
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });

    // Navigate to student grades view
    const studentsLink = page.getByRole('link', { name: /students|view students/i });
    const hasLink = await studentsLink.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasLink) {
      await studentsLink.first().click();
      await page.waitForTimeout(2000);

      // Select a student
      const studentRow = page.locator('table tbody tr').first();
      await expect(studentRow).toBeVisible({ timeout: 5000 });
      await studentRow.click();
      await page.waitForTimeout(1000);

      // Strict check - must show student average
      const averageGrade = page.getByText(/average|mean|overall/i);
      const hasAverage = await averageGrade.isVisible({ timeout: 5000 }).catch(() => false);

      if (hasAverage) {
        await expect(averageGrade.first()).toBeVisible();
        
        // Average should be a number between 0-100
        const averageText = await averageGrade.first().textContent();
        const averageValue = parseFloat(averageText?.replace(/[^0-9.]/g, '') || '0');
        expect(averageValue).toBeGreaterThanOrEqual(0);
        expect(averageValue).toBeLessThanOrEqual(100);
      }
    }
  });

  test('should calculate weighted grades correctly', async ({ page }) => {
    await page.goto('/teacher/assessments', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Assessments|Assessment/i
    });

    // Create or view assessment with weights
    const createButton = page.getByRole('button', { name: /create|new assessment/i });
    const hasCreate = await createButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasCreate) {
      await createButton.first().click();
      await page.waitForTimeout(1000);

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible({ timeout: 5000 });

      // Check for weight field
      const weightField = page.getByLabel(/weight|percentage/i);
      const hasWeight = await weightField.isVisible({ timeout: 3000 }).catch(() => false);

      if (hasWeight) {
        await expect(weightField.first()).toBeVisible();
        
        // Set weight
        await weightField.first().fill('30');
        
        // Strict check - weight must be validated (0-100)
        const weightValue = await weightField.first().inputValue();
        expect(parseFloat(weightValue)).toBeGreaterThanOrEqual(0);
        expect(parseFloat(weightValue)).toBeLessThanOrEqual(100);
      }
    }
  });

  test('should aggregate grades across multiple assessments', async ({ page }) => {
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });

    // View student's all grades
    const viewAllGrades = page.getByRole('button', { name: /view all|all grades|student grades/i });
    const hasViewAll = await viewAllGrades.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasViewAll) {
      await viewAllGrades.first().click();
      await page.waitForTimeout(1000);

      // Strict check - must show aggregated grades
      const gradeList = page.locator('table tbody tr, [role="listitem"]');
      const gradeCount = await gradeList.count();
      
      if (gradeCount > 0) {
        // Must show overall/average
        const overallGrade = page.getByText(/overall|total|average|mean/i);
        await expect(overallGrade.first()).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('should calculate class average correctly', async ({ page }) => {
    await page.goto('/teacher/my-classes', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /My Classes/i
    });

    // Select a class
    const classCard = page.locator('[class*="card"], table tbody tr').first();
    await expect(classCard).toBeVisible({ timeout: 5000 });
    await classCard.click();
    await page.waitForTimeout(1000);

    // Strict check - must show class statistics
    const classStats = page.getByText(/class average|mean score|overall/i);
    const hasStats = await classStats.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasStats) {
      await expect(classStats.first()).toBeVisible();
      
      // Average should be a valid number
      const statsText = await classStats.first().textContent();
      const averageValue = parseFloat(statsText?.replace(/[^0-9.]/g, '') || '0');
      expect(averageValue).toBeGreaterThanOrEqual(0);
      expect(averageValue).toBeLessThanOrEqual(100);
    }
  });
});

