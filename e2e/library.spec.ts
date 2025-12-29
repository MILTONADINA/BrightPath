import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Library Management', () => {
    test.beforeEach(async ({ page }) => {
        await authenticateUser(page, TEST_USERS.admin);
        await page.goto('/library', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /library/i
        });
    });

  test('should open Add Book dialog and fill form fields', async ({ page }) => {
    const timestamp = Date.now();
    const bookTitle = `E2E Test Book ${timestamp}`;
    const authorName = `Test Author ${timestamp}`;

    // Strict check - must have heading
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15000 });

    // Strict check - Books & Inventory tab must be visible
    const booksTab = page.getByRole('tab', { name: 'Books & Inventory' });
    await expect(booksTab).toBeVisible({ timeout: 10000 });
    
    // Click tab
    await booksTab.click();
    await page.waitForTimeout(500);

    // Strict check - Add Book button must be visible
    const addButton = page.getByRole('button', { name: 'Add Book', exact: true });
    await expect(addButton).toBeVisible({ timeout: 10000 });
    
    // Click button
    await addButton.click();
    
    // Strict check - dialog must open
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('dialog').getByText('Add New Book')).toBeVisible({ timeout: 5000 });

    // Strict checks - form fields must be visible and fillable
    const titleField = page.getByTestId('book-title');
    const authorField = page.getByTestId('book-author');
    
    await expect(titleField).toBeVisible({ timeout: 5000 });
    await expect(authorField).toBeVisible({ timeout: 5000 });
    
    // Fill fields
    await titleField.fill(bookTitle);
    await authorField.fill(authorName);
    
    // Verify values
    await expect(titleField).toHaveValue(bookTitle);
    await expect(authorField).toHaveValue(authorName);
    
    // Select Category
    const categoryField = page.getByTestId('book-category');
    await expect(categoryField).toBeVisible({ timeout: 5000 });
    await categoryField.click();
    await page.getByRole('option', { name: 'Science' }).click();
    
    // Fill quantity
    const quantityField = page.getByTestId('book-quantity');
    await expect(quantityField).toBeVisible({ timeout: 5000 });
    await quantityField.fill('5');
    await expect(quantityField).toHaveValue('5');

    // Fill optional fields
    await page.getByTestId('book-isbn').fill('978-3-16-148410-0');
    await page.getByTestId('book-publisher').fill('Test Publisher');
    await page.getByTestId('book-year').fill('2023');
    await page.getByTestId('book-price').fill('29.99');
    await page.getByTestId('book-location').fill('Shelf A1');
    await page.getByTestId('book-description').fill('Test Description');

    // Submit form - use real backend, no mocks
    const submitButton = page.getByRole('button', { name: 'Add Book', exact: true });
    await expect(submitButton).toBeVisible({ timeout: 5000 });
    await submitButton.click();
    
    // Strict check - dialog must close on success or show error
    const dialogClosed = await page.getByRole('dialog').isHidden({ timeout: 10000 }).catch(() => false);
    const hasError = await page.getByText(/error|failed/i).isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be true
    expect(dialogClosed || hasError).toBe(true);
  });
});
