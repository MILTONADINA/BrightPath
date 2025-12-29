import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";
import * as fs from 'fs';

test.describe("Finance Fee Profiles", () => {
    test("should allow creating and listing fee structures", async ({ page }) => {
        // Strict check - authentication must succeed
        await authenticateUser(page, TEST_USERS.finance);
        
        // Strict check - must NOT be on auth page
        expect(page.url()).not.toContain("/auth");

        await page.goto("/finance/fee-profiles", { waitUntil: "domcontentloaded" });
        await waitForDataLoad(page, {
            heading: "Fee Structures"
        });
        
        // Strict check - must have "Fee Structures" heading
        await expect(page.getByRole("heading", { name: "Fee Structures" })).toBeVisible({ timeout: 15000 });

        // Strict check - Create Button must be visible
        const createButton = page.getByRole("button", { name: "Create Structure" });
        await expect(createButton).toBeVisible({ timeout: 10000 });
        await expect(createButton).toBeEnabled();

        // Create a new structure
        await createButton.click();
        
        // Strict check - dialog must open
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await expect(page.getByText("Create Fee Structure")).toBeVisible({ timeout: 5000 });

        const timestamp = Date.now();
        const testName = `Fee Struct ${timestamp}`;
        
        // Strict checks - form fields must be visible and fillable
        const nameInput = page.locator("input[placeholder='e.g. Term 1 Tuition']");
        await expect(nameInput).toBeVisible({ timeout: 5000 });
        await nameInput.fill(testName);
        
        // Strict check - amount field must be visible
        const amountInput = page.locator("input[type='number']").first();
        await expect(amountInput).toBeVisible({ timeout: 5000 });
        await amountInput.fill("15000");
        
        // Submit
        const submitButton = page.getByRole("button", { name: "Create", exact: true });
        await expect(submitButton).toBeVisible({ timeout: 5000 });
        await submitButton.click();

        // Strict checks - created structure must be visible
        await expect(page.getByText(testName)).toBeVisible({ timeout: 10000 });
        await expect(page.getByText("15,000")).toBeVisible({ timeout: 10000 });

        // Clean up (Delete)
        const row = page.locator("tr", { hasText: testName });
        await expect(row).toBeVisible({ timeout: 5000 });
        
        const deleteButton = row.locator("button.text-destructive");
        await expect(deleteButton).toBeVisible({ timeout: 5000 });
        await deleteButton.click();

        // Strict check - confirm dialog must appear
        const confirmButton = page.getByRole("button", { name: "Continue" });
        await expect(confirmButton).toBeVisible({ timeout: 5000 });
        await confirmButton.click();

        // Strict check - structure must be removed
        await expect(page.getByText(testName)).not.toBeVisible({ timeout: 10000 });
    });
});
