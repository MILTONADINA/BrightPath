import { test, expect } from '@playwright/test';

const BASE = 'https://marketing-plum-sigma.vercel.app';

test.describe('Marketing Site — Live E2E', () => {

  test('homepage loads with hero heading', async ({ page }) => {
    await page.goto(BASE);
    await expect(page.locator('h1, h2, [class*="MuiTypography"]').first()).toBeVisible({ timeout: 15000 });
    const body = await page.textContent('body');
    expect(body).toContain('BrightPath');
  });

  test('homepage has Get Started CTA linking to portal', async ({ page }) => {
    await page.goto(BASE);
    const cta = page.locator('a:has-text("Get Started"), button:has-text("Get Started")');
    await expect(cta.first()).toBeVisible({ timeout: 10000 });
    const href = await cta.first().getAttribute('href');
    expect(href).toContain('bright-path-ten.vercel.app');
  });

  test('features page loads', async ({ page }) => {
    await page.goto(`${BASE}/features`);
    await page.waitForLoadState('networkidle');
    const title = await page.title();
    expect(title).toContain('BrightPath');
    const body = await page.textContent('body');
    expect(body).toContain('Attendance');
  });

  test('pricing page loads with plans', async ({ page }) => {
    await page.goto(`${BASE}/pricing`);
    await page.waitForLoadState('networkidle');
    const body = await page.textContent('body');
    expect(body).toContain('Free');
    expect(body).toContain('Professional');
    expect(body).toContain('Enterprise');
  });

  test('contact page loads with form', async ({ page }) => {
    await page.goto(`${BASE}/contact`);
    await page.waitForLoadState('networkidle');
    const form = page.locator('form, input[type="email"], textarea');
    await expect(form.first()).toBeVisible({ timeout: 10000 });
  });

  test('privacy page loads', async ({ page }) => {
    await page.goto(`${BASE}/privacy`);
    await page.waitForLoadState('networkidle');
    const body = await page.textContent('body');
    expect(body).toContain('Privacy');
    expect(body).toContain('BrightPath');
  });

  test('terms page loads', async ({ page }) => {
    await page.goto(`${BASE}/terms`);
    await page.waitForLoadState('networkidle');
    const body = await page.textContent('body');
    expect(body).toContain('Terms');
    expect(body).toContain('BrightPath');
  });

  test('no brightpath.school references on any page', async ({ page }) => {
    const pages = ['', '/features', '/pricing', '/contact', '/privacy', '/terms'];
    for (const p of pages) {
      await page.goto(`${BASE}${p}`);
      await page.waitForLoadState('networkidle');
      const body = await page.textContent('body') ?? '';
      expect(body).not.toContain('brightpath.school');
    }
  });

  test('header navigation works', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');
    // Click Features link in header nav
    const featuresLink = page.locator('header').getByRole('link', { name: 'Features' });
    if (await featuresLink.isVisible()) {
      await featuresLink.click();
      await page.waitForURL('**/features', { timeout: 10000 });
      expect(page.url()).toContain('/features');
    }
  });

  test('no console errors on homepage', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');
    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') && !e.includes('hydrat')
    );
    expect(realErrors).toHaveLength(0);
  });

  test('security headers present', async ({ page }) => {
    const response = await page.goto(BASE);
    const headers = response?.headers() ?? {};
    expect(headers['x-frame-options'] || headers['content-security-policy']).toBeTruthy();
    expect(headers['x-content-type-options']).toBe('nosniff');
  });

  test('404 page works', async ({ page }) => {
    const response = await page.goto(`${BASE}/this-page-does-not-exist`);
    expect(response?.status()).toBe(404);
  });
});
