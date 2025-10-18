import { test, expect } from '@playwright/test';

/**
 * Role Hierarchy E2E Tests
 * Tests role inheritance and level-based permissions
 */

test.describe('Role Hierarchy', () => {
  test('Admin has access to all school-level features', async ({ page }) => {
    await page.goto('/auth');
    await page.fill('[name="email"]', 'admin@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Verify navigation items
    await expect(page.locator('nav >> text="Students"')).toBeVisible();
    await expect(page.locator('nav >> text="Staff"')).toBeVisible();
    await expect(page.locator('nav >> text="Grades"')).toBeVisible();
    await expect(page.locator('nav >> text="Fees"')).toBeVisible();
    await expect(page.locator('nav >> text="Settings"')).toBeVisible();
    
    // Verify can access admin settings
    await page.goto('/settings');
    await expect(page.locator('text="School Settings"')).toBeVisible();
    await expect(page.locator('text="User Management"')).toBeVisible();
  });

  test('Principal inherits teacher permissions', async ({ page }) => {
    await page.goto('/auth');
    await page.fill('[name="email"]', 'principal@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Can access teacher features
    await page.goto('/grades');
    await expect(page).toHaveURL('/grades');
    
    await page.goto('/attendance');
    await expect(page).toHaveURL('/attendance');
    
    // Plus principal-specific features
    await page.goto('/reports/school');
    await expect(page).toHaveURL('/reports/school');
    
    // Can release grades (principal-only action)
    await page.goto('/grades/assessment/exam-verified-001');
    await expect(page.locator('button:has-text("Release Grades")')).toBeVisible();
  });

  test('HOD can verify within department only', async ({ page }) => {
    await page.goto('/auth');
    await page.fill('[name="email"]', 'hod@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to department grades
    await page.goto('/grades?department=math');
    
    // Can verify math department grades
    await page.click('text="Mathematics - Mid-Term"');
    await expect(page.locator('button:has-text("HOD Verify")')).toBeVisible();
    
    // Cannot verify other department grades
    await page.goto('/grades?department=science');
    await page.click('text="Science - Mid-Term"');
    await expect(page.locator('button:has-text("HOD Verify")')).toBeDisabled();
  });

  test('Teacher can only access assigned classes', async ({ page }) => {
    await page.goto('/auth');
    await page.fill('[name="email"]', 'teacher@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to classes
    await page.goto('/classes');
    
    // Verify can see assigned classes
    await expect(page.locator('text="Form 4A - Mathematics"')).toBeVisible();
    await expect(page.locator('text="Form 4B - Mathematics"')).toBeVisible();
    
    // Cannot see unassigned classes
    await expect(page.locator('text="Form 4A - Science"')).not.toBeVisible();
    
    // Try to access unassigned class directly
    await page.goto('/classes/unassigned-class-001');
    await expect(page.locator('text="Access Denied"')).toBeVisible();
  });

  test('Finance Officer cannot access grades', async ({ page }) => {
    await page.goto('/auth');
    await page.fill('[name="email"]', 'finance@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Verify grades not in navigation
    await expect(page.locator('nav >> text="Grades"')).not.toBeVisible();
    
    // Try to access grades directly
    await page.goto('/grades');
    await expect(page.locator('text="Access Denied"')).toBeVisible();
    await expect(page.locator('text="Required role: teacher"')).toBeVisible();
  });

  test('Parent can only view own children data', async ({ page }) => {
    await page.goto('/auth');
    await page.fill('[name="email"]', 'parent@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to children
    await page.goto('/parent/children');
    
    // Verify can see own children
    await expect(page.locator('text="John Doe"')).toBeVisible();
    await expect(page.locator('text="Jane Doe"')).toBeVisible();
    
    // Try to access another student
    await page.goto('/students/other-student-001');
    await expect(page.locator('text="Access Denied"')).toBeVisible();
  });

  test('Student can only view own data', async ({ page }) => {
    await page.goto('/auth');
    await page.fill('[name="email"]', 'student@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Can view own grades
    await page.goto('/student/grades');
    await expect(page).toHaveURL('/student/grades');
    await expect(page.locator('text="My Grades"')).toBeVisible();
    
    // Cannot access other students
    await page.goto('/students');
    await expect(page.locator('text="Access Denied"')).toBeVisible();
    
    // Cannot access staff areas
    await page.goto('/staff');
    await expect(page.locator('text="Access Denied"')).toBeVisible();
  });

  test('Multi-role user has combined permissions', async ({ page }) => {
    // User with both Teacher and HOD roles
    await page.goto('/auth');
    await page.fill('[name="email"]', 'teacher-hod@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Can access teacher features
    await page.goto('/attendance');
    await expect(page).toHaveURL('/attendance');
    
    // Can access HOD features
    await page.goto('/grades');
    await page.click('text="Mathematics - Mid-Term"');
    
    // Has both submit (teacher) and verify (HOD) buttons
    await expect(page.locator('button:has-text("Submit")')).toBeVisible();
    await expect(page.locator('button:has-text("HOD Verify")')).toBeVisible();
  });
});
