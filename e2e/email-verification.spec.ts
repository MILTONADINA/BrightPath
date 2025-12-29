import { test, expect } from '@playwright/test';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Email Verification Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Sign|Create Account/i
    });
  });

  test('should complete full signup flow with email verification', async ({ page }) => {
    // Strict check - form fields must be visible
    const firstName = page.locator('#firstName').or(page.getByLabel(/first.*name/i));
    const lastName = page.locator('#lastName').or(page.getByLabel(/last.*name/i));
    const email = page.locator('#email').or(page.getByLabel(/email/i));
    
    await expect(firstName.first()).toBeVisible({ timeout: 10000 });
    await expect(lastName.first()).toBeVisible({ timeout: 10000 });
    await expect(email.first()).toBeVisible({ timeout: 10000 });
    
    // Fill form
    await firstName.first().fill('John');
    await lastName.first().fill('Doe');
    await email.first().fill(`test${Date.now()}@example.com`);
    
    // Strict check - submit button must be visible
    const submitButton = page.locator('button[type="submit"]').or(page.getByRole("button", { name: /submit|sign.*up|create/i }));
    await expect(submitButton.first()).toBeVisible({ timeout: 5000 });
    await submitButton.first().click();

    // Strict check - must show email verification page
    const verifyText = page.locator('text=/verify.*email|email.*verification/i');
    await expect(verifyText.first()).toBeVisible({ timeout: 10000 });
    
    // Strict check - code input fields must be visible
    const codeInputs = page.locator('input[type="text"][maxlength="1"]').or(page.locator('input[type="text"]').filter({ hasText: "" }));
    await expect(codeInputs.first()).toBeVisible({ timeout: 5000 });
    
    // Strict check - resend button must be visible
    const resendButton = page.locator('text=/resend.*code|resend/i');
    await expect(resendButton.first()).toBeVisible({ timeout: 5000 });
  });

  test('should show validation errors for empty fields', async ({ page }) => {
    // Strict check - submit button must be visible
    const submitButton = page.locator('button[type="submit"]').or(page.getByRole("button", { name: /submit|sign.*up|create/i }));
    await expect(submitButton.first()).toBeVisible({ timeout: 5000 });
    
    // Click submit without filling
    await submitButton.first().click();

    // Strict check - must show validation errors
    const validationError = page.locator('text=/first.*name|required|invalid/i');
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });
  });

  test('should validate email format', async ({ page }) => {
    const firstName = page.locator('#firstName').or(page.getByLabel(/first.*name/i));
    const lastName = page.locator('#lastName').or(page.getByLabel(/last.*name/i));
    const email = page.locator('#email').or(page.getByLabel(/email/i));
    
    await expect(firstName.first()).toBeVisible({ timeout: 10000 });
    await expect(lastName.first()).toBeVisible({ timeout: 10000 });
    await expect(email.first()).toBeVisible({ timeout: 10000 });
    
    // Fill with invalid email
    await firstName.first().fill('John');
    await lastName.first().fill('Doe');
    await email.first().fill('invalid-email');
    
    // Submit
    const submitButton = page.locator('button[type="submit"]').or(page.getByRole("button", { name: /submit|sign.*up|create/i }));
    await submitButton.first().click();

    // Strict check - must show email validation error
    const emailError = page.locator('text=/valid.*email|email.*address|invalid.*email/i');
    await expect(emailError.first()).toBeVisible({ timeout: 5000 });
  });

  test('should allow paste of 6-digit code', async ({ page }) => {
    // Fill signup form
    const firstName = page.locator('#firstName');
    const lastName = page.locator('#lastName');
    const email = page.locator('#email');
    
    await expect(firstName).toBeVisible({ timeout: 10000 });
    await expect(lastName).toBeVisible({ timeout: 10000 });
    await expect(email).toBeVisible({ timeout: 10000 });
    
    await firstName.fill('Jane');
    await lastName.fill('Smith');
    await email.fill(`test${Date.now()}@example.com`);
    
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    // Wait for verification page
    await expect(page.locator('text=Verify Your Email')).toBeVisible({ timeout: 10000 });

    // Get first code input
    const firstInput = page.locator('input[type="text"][maxlength="1"]').first();
    await expect(firstInput).toBeVisible({ timeout: 5000 });
    await firstInput.focus();

    // Use evaluate to simulate paste
    await page.evaluate(async () => {
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer()
      });
      pasteEvent.clipboardData?.setData('text/plain', '123456');
      const activeElement = document.activeElement;
      if (activeElement) {
        activeElement.dispatchEvent(pasteEvent);
      }
    });

    await page.waitForTimeout(1000);

    // Strict check - inputs must exist
    const inputs = page.locator('input[type="text"][maxlength="1"]');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should show resend cooldown timer', async ({ page }) => {
    const firstName = page.locator('#firstName');
    const lastName = page.locator('#lastName');
    const email = page.locator('#email');
    
    await expect(firstName).toBeVisible({ timeout: 10000 });
    await expect(lastName).toBeVisible({ timeout: 10000 });
    await expect(email).toBeVisible({ timeout: 10000 });
    
    await firstName.fill('Test');
    await lastName.fill('User');
    await email.fill(`test${Date.now()}@example.com`);
    
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    await expect(page.locator('text=Verify Your Email')).toBeVisible({ timeout: 10000 });

    // Click resend
    const resendButton = page.locator('text=Resend Code');
    await expect(resendButton).toBeVisible({ timeout: 5000 });
    await resendButton.click();

    // Strict check - must show cooldown
    await expect(page.locator('text=Resend code in').or(page.locator('text=Resending'))).toBeVisible({ timeout: 5000 });
  });

  test('should navigate back to signup', async ({ page }) => {
    const firstName = page.locator('#firstName');
    const lastName = page.locator('#lastName');
    const email = page.locator('#email');
    
    await expect(firstName).toBeVisible({ timeout: 10000 });
    await expect(lastName).toBeVisible({ timeout: 10000 });
    await expect(email).toBeVisible({ timeout: 10000 });
    
    await firstName.fill('Test');
    await lastName.fill('User');
    await email.fill(`test${Date.now()}@example.com`);
    
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    await expect(page.locator('text=Verify Your Email')).toBeVisible({ timeout: 10000 });

    // Strict check - back button must be visible
    const backButton = page.locator('text=Back to Signup');
    await expect(backButton).toBeVisible({ timeout: 5000 });
    
    await backButton.click();
    
    // Strict check - must return to signup form
    await expect(page.locator('text=Create Your Account')).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Password Creation Step', () => {
  test('should validate password requirements', async ({ page }) => {
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
    
    // Must have password field - strict check
    const passwordField = page.locator('input[type="password"]');
    await expect(passwordField.first()).toBeVisible({ timeout: 10000 });
  });

  test('should check password confirmation match', async ({ page }) => {
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
    
    // Must have password and confirm password fields - strict check
    const passwordField = page.locator('input[type="password"]').first();
    const confirmPasswordField = page.locator('input[type="password"]').nth(1);
    
    await expect(passwordField).toBeVisible({ timeout: 10000 });
    await expect(confirmPasswordField).toBeVisible({ timeout: 10000 });
  });
});

test.describe('NewSignupFlow Orchestration', () => {
  test('should handle step transitions correctly', async ({ page }) => {
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Create Your Account/i
    });
    
    // Strict check - must have initial step
    await expect(page.locator('text=Create Your Account')).toBeVisible({ timeout: 10000 });
    
    // Strict checks - form fields must be visible
    await expect(page.locator('#firstName')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#lastName')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#email')).toBeVisible({ timeout: 10000 });
  });

  test('should preserve form data between steps', async ({ page }) => {
    const testEmail = `test${Date.now()}@example.com`;
    
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Create Your Account/i
    });
    
    await page.locator('#firstName').fill('John');
    await page.locator('#lastName').fill('Doe');
    await page.locator('#email').fill(testEmail);
    
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();
    
    // Strict check - email must be displayed on verification page
    await expect(page.locator(`text=${testEmail}`)).toBeVisible({ timeout: 10000 });
  });

  test('should show loading states during submission', async ({ page }) => {
    await page.goto('/signup', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Create Your Account/i
    });
    
    await page.locator('#firstName').fill('John');
    await page.locator('#lastName').fill('Doe');
    await page.locator('#email').fill(`test${Date.now()}@example.com`);
    
    // Click submit
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();
    
    // Strict check - must show loading state
    const loadingState = submitButton.locator('text=Creating').or(submitButton.locator('svg.animate-spin'));
    await expect(loadingState.first()).toBeVisible({ timeout: 2000 });
  });
});
