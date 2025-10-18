import { test, expect } from '@playwright/test';

/**
 * Messaging Scope E2E Tests
 * Tests role-based messaging permissions and scope validation
 */

test.describe('Messaging Scope Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth');
  });

  test('Teacher can message students in their class', async ({ page }) => {
    // Login as Teacher
    await page.fill('[name="email"]', 'teacher@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    // Navigate to messaging
    await page.goto('/messaging/compose');
    
    // Select class scope
    await page.click('select[name="recipientType"]');
    await page.click('option:has-text("My Classes")');
    await page.click('select[name="classSection"]');
    await page.click('option:has-text("Form 4A")');
    
    // Compose message
    await page.fill('input[name="subject"]', 'Homework Assignment');
    await page.fill('textarea[name="message"]', 'Please complete exercises 1-10 by Friday.');
    
    // Send message
    await page.click('button:has-text("Send Message")');
    
    // Verify success
    await expect(page.locator('text="Message sent successfully"')).toBeVisible();
  });

  test('Teacher cannot message students in other classes', async ({ page }) => {
    await page.fill('[name="email"]', 'teacher@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Try to select class they don't teach
    await page.click('select[name="recipientType"]');
    await page.click('option:has-text("All Students")');
    
    // Verify option is disabled or error shown
    await page.fill('input[name="subject"]', 'Test');
    await page.fill('textarea[name="message"]', 'Test message');
    await page.click('button:has-text("Send Message")');
    
    // Verify validation error
    await expect(page.locator('text="You can only message students in your assigned classes"')).toBeVisible();
  });

  test('HOD can message department teachers', async ({ page }) => {
    await page.fill('[name="email"]', 'hod@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Select department scope
    await page.click('select[name="recipientType"]');
    await page.click('option:has-text("Department Staff")');
    
    // Verify department is auto-selected
    await expect(page.locator('select[name="department"]')).toHaveValue('math-dept');
    
    // Compose and send
    await page.fill('input[name="subject"]', 'Department Meeting');
    await page.fill('textarea[name="message"]', 'Meeting on Friday at 2pm.');
    await page.click('button:has-text("Send Message")');
    
    await expect(page.locator('text="Message sent successfully"')).toBeVisible();
  });

  test('HOD cannot message outside department', async ({ page }) => {
    await page.fill('[name="email"]', 'hod@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Try to select different department
    await page.click('select[name="recipientType"]');
    await page.click('option:has-text("Department Staff")');
    await page.selectOption('select[name="department"]', 'science-dept');
    
    await page.fill('input[name="subject"]', 'Test');
    await page.fill('textarea[name="message"]', 'Test message');
    await page.click('button:has-text("Send Message")');
    
    // Verify error
    await expect(page.locator('text="You can only message within your department"')).toBeVisible();
  });

  test('Principal can broadcast to all staff', async ({ page }) => {
    await page.fill('[name="email"]', 'principal@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Select broadcast option
    await page.click('select[name="recipientType"]');
    await page.click('option:has-text("All Staff")');
    
    // Compose announcement
    await page.fill('input[name="subject"]', 'School Announcement');
    await page.fill('textarea[name="message"]', 'Important update for all staff members.');
    
    // Verify recipient count
    await expect(page.locator('text="45 recipients"')).toBeVisible();
    
    await page.click('button:has-text("Send Message")');
    await expect(page.locator('text="Message sent successfully"')).toBeVisible();
  });

  test('Parent can only message class teacher and principal', async ({ page }) => {
    await page.fill('[name="email"]', 'parent@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Verify recipient options are limited
    await page.click('select[name="recipientType"]');
    const options = page.locator('select[name="recipientType"] option');
    await expect(options).toHaveCount(2);
    await expect(page.locator('option:has-text("Class Teacher")')).toBeVisible();
    await expect(page.locator('option:has-text("Principal")')).toBeVisible();
    
    // Verify bulk options not available
    await expect(page.locator('option:has-text("All")')).not.toBeVisible();
  });

  test('Parent cannot send bulk messages', async ({ page }) => {
    await page.fill('[name="email"]', 'parent@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Verify bulk messaging UI is hidden
    await expect(page.locator('input[type="checkbox"][name="isBulk"]')).not.toBeVisible();
    
    // Verify max recipient count enforced
    await page.fill('input[name="subject"]', 'Test');
    await page.fill('textarea[name="message"]', 'Test message');
    
    // Try to add more than 5 recipients (should fail)
    // This would be tested with specific recipient selection UI
  });

  test('Message validation prevents empty content', async ({ page }) => {
    await page.fill('[name="email"]', 'teacher@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Try to send without content
    await page.click('button:has-text("Send Message")');
    
    // Verify validation errors
    await expect(page.locator('text="Subject must be at least 3 characters"')).toBeVisible();
    await expect(page.locator('text="Message must be at least 10 characters"')).toBeVisible();
    await expect(page.locator('text="At least one recipient is required"')).toBeVisible();
  });

  test('SMS length limit enforced', async ({ page }) => {
    await page.fill('[name="email"]', 'principal@test.school');
    await page.fill('[name="password"]', 'TestPassword123!');
    await page.click('button[type="submit"]');
    
    await page.goto('/messaging/compose');
    
    // Select SMS channel
    await page.click('input[value="sms"]');
    
    // Enter long message
    const longMessage = 'a'.repeat(200);
    await page.fill('textarea[name="message"]', longMessage);
    
    // Verify character count warning
    await expect(page.locator('text="160 character limit"')).toBeVisible();
    await expect(page.locator('[data-chars="200"]')).toHaveClass(/text-destructive/);
    
    // Verify cannot send
    await page.click('button:has-text("Send Message")');
    await expect(page.locator('text="SMS message must be less than 160 characters"')).toBeVisible();
  });
});
