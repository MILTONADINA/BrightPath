import { test, expect } from '@playwright/test';

/**
 * Grade Workflow E2E Tests
 * Tests the complete grade release workflow with role-based permissions
 */

test.describe('Grade Workflow', () => {
  test.beforeEach(async ({ page }) => {
    // Login as admin to set up test data
    await page.goto('/auth');
    await page.fill('[name="email"]', 'admin@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('Teacher can submit grades for assigned class', async ({ page }) => {
    // Navigate to grades
    await page.goto('/grades');
    
    // Select an assessment
    await page.click('text="Mid-Term Exam"');
    
    // Enter grades
    await page.click('text="Enter Grades"');
    await page.fill('[data-student-id="student-001"] input[name="score"]', '85');
    await page.fill('[data-student-id="student-001"] textarea[name="remarks"]', 'Excellent');
    await page.click('button:has-text("Save Grades")');
    
    // Verify success
    await expect(page.locator('text="Grades saved successfully"')).toBeVisible();
    
    // Submit for verification
    await page.click('button:has-text("Submit for Verification")');
    await page.fill('textarea[name="comment"]', 'All grades entered and verified');
    await page.click('button:has-text("Confirm Submit")');
    
    // Verify status changed
    await expect(page.locator('[data-status="submitted"]')).toBeVisible();
  });

  test('HOD can verify department grades', async ({ page }) => {
    // Login as HOD
    await page.goto('/auth');
    await page.fill('[name="email"]', 'hod@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to grades
    await page.goto('/grades');
    await page.click('text="Mid-Term Exam"');
    
    // Verify HOD verify button is visible
    await expect(page.locator('button:has-text("HOD Verify")')).toBeVisible();
    
    // Verify grades
    await page.click('button:has-text("HOD Verify")');
    await page.fill('textarea[name="comment"]', 'Department verification complete');
    await page.click('button:has-text("Confirm Verify")');
    
    // Verify status changed
    await expect(page.locator('[data-status="hod_verified"]')).toBeVisible();
  });

  test('Exam Officer cannot verify before HOD', async ({ page }) => {
    // Login as Exam Officer
    await page.goto('/auth');
    await page.fill('[name="email"]', 'exam@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to draft assessment
    await page.goto('/grades/assessment/draft-001');
    
    // Verify Exam Verify button is disabled
    const examVerifyButton = page.locator('button:has-text("Exam Verify")');
    await expect(examVerifyButton).toBeDisabled();
    
    // Verify tooltip shows reason
    await examVerifyButton.hover();
    await expect(page.locator('text="Requires HOD verification first"')).toBeVisible();
  });

  test('Principal can release verified grades', async ({ page }) => {
    // Login as Principal
    await page.goto('/auth');
    await page.fill('[name="email"]', 'principal@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to exam verified assessment
    await page.goto('/grades/assessment/exam-verified-001');
    
    // Release grades
    await page.click('button:has-text("Release Grades")');
    await page.fill('textarea[name="comment"]', 'Grades approved for release to students');
    await page.click('button:has-text("Confirm Release")');
    
    // Verify status changed
    await expect(page.locator('[data-status="released"]')).toBeVisible();
    await expect(page.locator('text="Grades released successfully"')).toBeVisible();
  });

  test('Student can only view released grades', async ({ page }) => {
    // Login as Student
    await page.goto('/auth');
    await page.fill('[name="email"]', 'student@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to grades
    await page.goto('/student/grades');
    
    // Verify released grades are visible
    await expect(page.locator('[data-status="released"]')).toBeVisible();
    await expect(page.locator('text="Mid-Term Exam: 85"')).toBeVisible();
    
    // Verify unreleased grades are not visible
    await expect(page.locator('[data-status="submitted"]')).not.toBeVisible();
    await expect(page.locator('[data-status="hod_verified"]')).not.toBeVisible();
  });

  test('Workflow audit trail is maintained', async ({ page }) => {
    // Navigate to assessment with complete workflow
    await page.goto('/grades/assessment/released-001');
    
    // Open audit trail
    await page.click('button:has-text("View History")');
    
    // Verify all workflow events
    await expect(page.locator('text="Submitted by Teacher"')).toBeVisible();
    await expect(page.locator('text="Verified by HOD"')).toBeVisible();
    await expect(page.locator('text="Verified by Exam Officer"')).toBeVisible();
    await expect(page.locator('text="Released by Principal"')).toBeVisible();
    
    // Verify comments are logged
    await expect(page.locator('text="All grades entered and verified"')).toBeVisible();
    await expect(page.locator('text="Department verification complete"')).toBeVisible();
  });

  test('Teacher cannot edit released grades', async ({ page }) => {
    // Navigate to released assessment
    await page.goto('/grades/assessment/released-001');
    
    // Verify edit controls are disabled
    const scoreInputs = page.locator('input[name="score"]');
    await expect(scoreInputs.first()).toBeDisabled();
    
    // Verify edit button is not visible
    await expect(page.locator('button:has-text("Edit Grades")')).not.toBeVisible();
  });
});

test.describe('Grade Workflow Validation', () => {
  test('Invalid score is rejected', async ({ page }) => {
    await page.goto('/grades/assessment/draft-001');
    
    // Try to enter invalid score
    await page.fill('[data-student-id="student-001"] input[name="score"]', '150');
    await page.click('button:has-text("Save Grades")');
    
    // Verify validation error
    await expect(page.locator('text="Score cannot exceed 100"')).toBeVisible();
  });

  test('Comment is required for workflow actions', async ({ page }) => {
    await page.goto('/grades/assessment/submitted-001');
    
    // Try to verify without comment
    await page.click('button:has-text("HOD Verify")');
    await page.click('button:has-text("Confirm Verify")');
    
    // Verify validation error
    await expect(page.locator('text="Comment must be at least 5 characters"')).toBeVisible();
  });
});
