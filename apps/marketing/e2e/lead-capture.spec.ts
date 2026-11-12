/**
 * FR-013 (BP-LEAD-CAPTURE-001) and its follow-up sibling (BP-LEAD-FOLLOWUP-001):
 * public marketing pages render while lead operations are unapproved, and the
 * capture and follow-up controls and direct calls stay denied separately.
 *
 * Release posture: LB-08 interim Option A pauses the public lead form; the
 * contact page is static, collects nothing and offers email (mailto) as the
 * only contact path (apps/marketing/src/app/contact/page.tsx). The backend side
 * of "direct calls remain denied" (the release gate on /leads) is proved by
 * backend/src/leads/lead-release-gate.spec.ts; this spec proves the public
 * surface exposes no capture or follow-up control and makes no lead request.
 *
 * Test names follow the feature 04 Test Coverage Map anchors:
 * describe("BPA-ADMISSIONS D4") + it("<AC id>: <scenario title>").
 */
import { test, expect, type Page, type Request } from '@playwright/test';

const PUBLIC_PAGES = ['/', '/features', '/pricing', '/contact', '/privacy', '/terms'] as const;

/** Any path that could carry a lead, contact, inquiry or follow-up submission. */
const LEAD_PATH =
  /\/(?:api\/)?(?:v\d+\/)?(?:leads?|contact(?:-requests?)?|inquir(?:y|ies)|enquir(?:y|ies)|follow-?ups?|demo-requests?)(?:[/?#]|$)/i;

const CAPTURE_CONTROLS = 'form, input, textarea, select, button[type="submit"], [contenteditable="true"]';

/** Records every non-safe request and every request to a lead-like path. */
function watchRequests(page: Page) {
  const mutating: string[] = [];
  const leadLike: string[] = [];
  page.on('request', (request: Request) => {
    const method = request.method();
    const line = `${method} ${request.url()}`;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) mutating.push(line);
    const { pathname } = new URL(request.url());
    if (LEAD_PATH.test(pathname) && pathname !== '/contact') leadLike.push(line);
  });
  return { mutating, leadLike };
}

test.describe('BPA-ADMISSIONS D4', () => {
  test('BP-BLUEPRINT-0382-R01-AC-001: Lead capture: Gate public marketing lead capture and follow-up as separate approved operations', async ({ page }) => {
    const seen = watchRequests(page);

    // Page rendering works while lead capture is unapproved.
    const response = await page.goto('/contact');
    expect(response?.status()).toBe(200);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Contact Us' })).toBeVisible();

    // The paused form is replaced by an email fallback only.
    const mailto = page.locator('a[href^="mailto:"]');
    await expect(mailto.first()).toBeVisible();
    expect(await mailto.first().getAttribute('href')).toMatch(/^mailto:[^?\s]+@[^?\s]+$/);
    await expect(page.getByText('We read every message and reply by email')).toBeVisible();

    // No capture control is exposed: no form, field or submit control.
    await expect(page.locator(CAPTURE_CONTROLS)).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /send|submit|request|book|enquire|inquire|apply/i })).toHaveCount(0);

    // The server HTML carries no form markup either (nothing hydrates one in).
    const html = await (await page.request.get('/contact')).text();
    expect(html).not.toMatch(/<form[\s>]/i);
    expect(html).not.toMatch(/<(?:input|textarea|select)[\s>]/i);

    // Interacting with the page sends no lead request.
    await mailto.first().hover();
    await page.keyboard.press('Tab');
    await page.waitForLoadState('networkidle');
    expect(seen.mutating).toEqual([]);
    expect(seen.leadLike).toEqual([]);

    // A direct call to a lead-capture path on the public origin is not served.
    for (const path of ['/api/leads', '/api/contact', '/api/inquiries']) {
      const direct = await page.request.post(path, {
        data: { name: 'Probe', email: 'probe@example.org', message: 'probe' },
        failOnStatusCode: false,
      });
      expect(direct.status(), `${path} must not accept a lead`).toBeGreaterThanOrEqual(400);
    }
  });

  test('BP-BLUEPRINT-0382-R02-AC-001: Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations', async ({ page }) => {
    const seen = watchRequests(page);

    for (const path of PUBLIC_PAGES) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} renders`).toBe(200);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1, h2, [class*="MuiTypography"]').first()).toBeVisible();

      // No capture or follow-up control on any public page.
      await expect(page.locator(CAPTURE_CONTROLS), `${path} capture controls`).toHaveCount(0);
      await expect(page.getByRole('button', { name: /follow[- ]?up/i })).toHaveCount(0);
      await expect(page.getByRole('link', { name: /follow[- ]?up/i })).toHaveCount(0);
      const leadLinks = await page.locator('a[href]').evaluateAll((anchors) =>
        anchors
          .map((a) => a.getAttribute('href') ?? '')
          .filter((href) => /\/(?:leads?|follow-?ups?)(?:[/?#]|$)/i.test(href)),
      );
      expect(leadLinks, `${path} links to a lead operation`).toEqual([]);
    }

    expect(seen.mutating).toEqual([]);
    expect(seen.leadLike).toEqual([]);

    // A direct follow-up call on the public origin is not served.
    const direct = await page.request.post('/api/leads/00000000-0000-4000-8000-000000000000/follow-ups', {
      data: { channel: 'EMAIL', disposition: 'REACHED' },
      failOnStatusCode: false,
    });
    expect(direct.status()).toBeGreaterThanOrEqual(400);
  });
});
