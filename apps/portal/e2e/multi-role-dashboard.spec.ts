import { test, expect } from '@playwright/test';

test.describe('Multi-Role Dashboard Stability', () => {
  const roleDashboards = [
    { route: '/admin/dashboard', label: 'Admin Dashboard' },
    { route: '/teacher/home', label: 'Teacher Home' },
    { route: '/parent/home', label: 'Parent Home' },
    { route: '/student/home', label: 'Student Home' },
    { route: '/finance/dashboard', label: 'Finance Dashboard' },
  ];

  for (const { route, label } of roleDashboards) {
    test(`${label} (${route}) does not crash without auth — redirects gracefully`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      // Clear auth state
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());

      // Navigate to the protected route
      await page.goto(route);
      await page.waitForLoadState('networkidle');

      // Should either redirect to auth or render without JS errors
      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch') &&
        !e.includes('NetworkError') &&
        !e.includes('AbortError')
      );
      expect(realErrors).toHaveLength(0);

      // Verify the page either redirected to auth or rendered content (not a blank page)
      const currentUrl = page.url();
      const hasContent = await page.locator('body').textContent();
      expect(hasContent).toBeTruthy();

      // If not redirected, page should at least show something meaningful
      if (!currentUrl.includes('/auth') && !currentUrl.includes('/login')) {
        const visibleContent = page.locator(
          'nav, [role="navigation"], header, main, [role="main"], h1, h2'
        );
        // At minimum the page should have some structure
        const bodyHTML = await page.locator('body').innerHTML();
        expect(bodyHTML.length).toBeGreaterThan(50);
      }
    });

    test(`${label} (${route}) does not crash with mock auth`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      // Set mock auth state
      await page.goto('/');
      await page.evaluate(() => {
        localStorage.setItem('sb-auth-token', JSON.stringify({
          access_token: 'mock-token-for-e2e',
          refresh_token: 'mock-refresh',
          expires_at: Date.now() + 3600000,
          user: { id: 'e2e-user', email: 'e2e@brightpath.school', role: 'admin' },
        }));
      });

      await page.goto(route);
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch') &&
        !e.includes('NetworkError') &&
        !e.includes('AbortError')
      );
      expect(realErrors).toHaveLength(0);
    });
  }
});
