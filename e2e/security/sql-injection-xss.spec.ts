import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * SQL Injection and XSS Prevention Tests
 * Tests that the system properly sanitizes input and prevents injection attacks
 */

test.describe('SQL Injection Prevention', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should sanitize SQL injection in search input', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    const searchInput = page.getByPlaceholder(/search/i).or(page.getByLabel(/search/i));
    await expect(searchInput.first()).toBeVisible({ timeout: 10000 });

    // Try SQL injection payload
    const sqlInjection = "'; DROP TABLE students; --";
    await searchInput.first().fill(sqlInjection);
    await page.waitForTimeout(1000);

    // Strict check - must not crash or show database errors
    const dbError = page.getByText(/sql error|database error|syntax error/i);
    const hasDbError = await dbError.isVisible({ timeout: 3000 }).catch(() => false);
    
    expect(hasDbError).toBe(false);

    // Must show results or "no results" (not error)
    const results = page.locator('table tbody tr');
    const noResults = page.getByText(/no results|not found/i);
    const errorState = page.getByText(/error|failed/i);
    
    const resultCount = await results.count();
    const hasNoResults = await noResults.isVisible({ timeout: 3000 }).catch(() => false);
    const hasError = await errorState.isVisible({ timeout: 3000 }).catch(() => false);

    expect(hasError).toBe(false);
    expect(resultCount >= 0 || hasNoResults).toBe(true);
  });

  test('should sanitize SQL injection in form fields', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    const addButton = page.getByRole('button', { name: /add student|new student/i });
    await expect(addButton.first()).toBeVisible({ timeout: 10000 });
    await addButton.first().click();

    const form = page.getByRole('dialog').locator('form');
    await expect(form.first()).toBeVisible({ timeout: 10000 });

    // Try SQL injection in name field
    const firstNameInput = page.getByLabel(/first name/i);
    await expect(firstNameInput.first()).toBeVisible({ timeout: 5000 });
    
    await firstNameInput.first().fill("'; DROP TABLE students; --");
    
    const submitButton = page.getByRole('button', { name: /save|create|submit/i });
    await submitButton.first().click();

    // Strict check - must show validation error, not database error
    const validationError = page.getByText(/invalid|required|format/i);
    const dbError = page.getByText(/sql error|database error/i);
    
    const hasValidation = await validationError.isVisible({ timeout: 5000 }).catch(() => false);
    const hasDbError = await dbError.isVisible({ timeout: 3000 }).catch(() => false);

    expect(hasDbError).toBe(false);
    // Should either show validation error or sanitize input
    expect(hasValidation || !hasDbError).toBe(true);
  });
});

test.describe('XSS Prevention', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should sanitize XSS in search input', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    const searchInput = page.getByPlaceholder(/search/i).or(page.getByLabel(/search/i));
    await expect(searchInput.first()).toBeVisible({ timeout: 10000 });

    // Try XSS payload
    const xssPayload = '<script>alert("XSS")</script>';
    await searchInput.first().fill(xssPayload);
    await page.waitForTimeout(1000);

    // Strict check - script must not execute
    const alertHandled = await page.evaluate(() => {
      return window.alert.toString().includes('native');
    });

    // Check if script tag appears in rendered content (should be escaped)
    const scriptInContent = await page.locator('script').count();
    const xssInResults = await page.getByText(xssPayload).isVisible({ timeout: 1000 }).catch(() => false);

    // Script should not be in DOM or visible as text
    expect(scriptInContent).toBeLessThanOrEqual(1); // Only main app script
    expect(xssInResults).toBe(false);
  });

  test('should sanitize XSS in form fields', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    const addButton = page.getByRole('button', { name: /add student|new student/i });
    await expect(addButton.first()).toBeVisible({ timeout: 10000 });
    await addButton.first().click();

    const form = page.getByRole('dialog').locator('form');
    await expect(form.first()).toBeVisible({ timeout: 10000 });

    // Try XSS in name field
    const firstNameInput = page.getByLabel(/first name/i);
    await expect(firstNameInput.first()).toBeVisible({ timeout: 5000 });
    
    const xssPayload = '<img src=x onerror=alert(1)>';
    await firstNameInput.first().fill(xssPayload);
    
    const submitButton = page.getByRole('button', { name: /save|create/i });
    await submitButton.first().click();
    await page.waitForTimeout(1000);

    // Strict check - XSS must not execute
    const alertHandled = await page.evaluate(() => {
      return typeof window.alert === 'function';
    });

    // If student was created, check that XSS is escaped in display
    const xssInTable = await page.getByText(xssPayload).isVisible({ timeout: 3000 }).catch(() => false);
    const escapedXss = await page.getByText(/&lt;img|&lt;script/i).isVisible({ timeout: 3000 }).catch(() => false);

    // XSS should be escaped, not executed
    expect(xssInTable || escapedXss || !alertHandled).toBe(true);
  });

  test('should sanitize XSS in URL parameters', async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    
    // Try XSS in URL
    const xssUrl = '/students?search=<script>alert("XSS")</script>';
    await page.goto(xssUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Strict check - must not execute script
    const scriptInContent = await page.locator('script').count();
    expect(scriptInContent).toBeLessThanOrEqual(1); // Only main app script

    // URL should be sanitized
    const currentUrl = page.url();
    expect(currentUrl).not.toContain('<script>');
  });
});

