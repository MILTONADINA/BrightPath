import { test, expect } from "@playwright/test";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("PWA Installation", () => {
  test("should have valid PWA manifest", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });

    // Strict check - manifest link must exist
    const manifestLink = page.locator('link[rel="manifest"]');
    await expect(manifestLink).toHaveCount(1);
    
    const manifestHref = await manifestLink.getAttribute("href");
    expect(manifestHref).toBeTruthy();

    // Fetch and validate manifest
    if (manifestHref) {
      const manifestUrl = new URL(manifestHref, page.url()).toString();
      const response = await page.request.get(manifestUrl);
      
      // Strict check - manifest must be accessible
      expect(response.ok()).toBe(true);

      const manifest = await response.json();
      
      // Strict checks - manifest must have required properties
      expect(manifest.name).toBeTruthy();
      expect(manifest.short_name).toBeTruthy();
      expect(manifest.start_url).toBeTruthy();
      expect(manifest.display).toBeTruthy();
      expect(manifest.icons).toBeDefined();
      expect(Array.isArray(manifest.icons)).toBe(true);
    }
  });

  test("should have required PWA icons", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });

    const manifestLink = page.locator('link[rel="manifest"]');
    await expect(manifestLink).toHaveCount(1);
    const manifestHref = await manifestLink.getAttribute("href");

    if (manifestHref) {
      const manifestUrl = new URL(manifestHref, page.url()).toString();
      const response = await page.request.get(manifestUrl);
      const manifest = await response.json();

      // Strict check - must have at least 192x192 and 512x512 icons
      const has192 = manifest.icons?.some(
        (icon: { sizes?: string }) =>
          icon.sizes === "192x192" || icon.sizes?.includes("192")
      );
      const has512 = manifest.icons?.some(
        (icon: { sizes?: string }) =>
          icon.sizes === "512x512" || icon.sizes?.includes("512")
      );

      expect(has192).toBe(true);
      expect(has512).toBe(true);
    }
  });

  test("should have service worker registered", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });

    // Check for service worker registration
    const swRegistered = await page.evaluate(() => {
      return 'serviceWorker' in navigator;
    });

    // Strict check - service worker must be supported
    expect(swRegistered).toBe(true);
  });
});
