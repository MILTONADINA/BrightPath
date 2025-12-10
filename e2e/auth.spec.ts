import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test("Auth page loads and displays login form", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });

    // Verify auth page loads with key elements
    await expect(page.locator("h1, h2, h3").first()).toBeVisible({
      timeout: 15000,
    });

    // Check for email/password inputs
    const emailInput = page
      .getByPlaceholder(/email/i)
      .or(page.getByLabel(/email/i));
    const passwordInput = page
      .getByPlaceholder(/password/i)
      .or(page.getByLabel(/password/i));

    await expect(emailInput.first()).toBeVisible();
    await expect(passwordInput.first()).toBeVisible();
  });

  test("School admin signup page loads with type selection", async ({
    page,
  }) => {
    await page.goto("/school-admin/signup", { waitUntil: "domcontentloaded" });

    // Verify the setup type options are visible
    await expect(
      page.getByRole("heading", { name: "Standalone School" })
    ).toBeVisible({
      timeout: 30000,
    });
    await expect(
      page.getByRole("heading", { name: "Group of Schools" })
    ).toBeVisible();
  });

  test("School admin signup form loads with type=standalone", async ({
    page,
  }) => {
    await page.goto("/school-admin/signup?type=standalone", {
      waitUntil: "domcontentloaded",
    });

    // Verify the form is ready (not the type selection)
    // Note: The label includes an asterisk "*"
    await expect(page.getByLabel(/School name/i)).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByLabel(/First name/i)).toBeVisible();
    await expect(page.getByLabel(/Email/i)).toBeVisible();
  });

  test("Protected routes redirect to auth", async ({ page }) => {
    // Try to access dashboard without auth
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });

    // Should redirect to auth or show login prompt
    await page
      .waitForURL(/\/(auth|signin|login|)/, { timeout: 15000 })
      .catch(() => {});

    // Page should show something auth-related or be on auth page
    const isOnAuth = page.url().includes("/auth");
    const hasAuthElement = await page
      .getByText(/sign in|log in|authenticate/i)
      .first()
      .isVisible()
      .catch(() => false);

    expect(isOnAuth || hasAuthElement).toBeTruthy();
  });
});
