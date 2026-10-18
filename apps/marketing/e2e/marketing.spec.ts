import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import {
  normalizeApiBaseUrl,
  normalizePortalUrl,
} from '../src/lib/constants';
import { findUnsupportedClaims } from '../src/lib/public-claims';


/** Every App Router page route under `dir`; route groups add no segment. */
function appRoutes(dir: string, base = ''): string[] {
  const routes: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (/^[_@]/.test(entry.name)) continue;
      const grouped = /^\(.*\)$/.test(entry.name);
      routes.push(...appRoutes(join(dir, entry.name), grouped ? base : `${base}/${entry.name}`));
    } else if (/^page\.(?:tsx|ts|jsx|js|mdx)$/.test(entry.name)) {
      routes.push(base || '/');
    }
  }
  return routes;
}

/** Every public-copy surface of the current page: text, title and metadata. */
async function publicCopy(page: Page): Promise<Array<[string, string]>> {
  const dom = await page.evaluate(() => {
    const skipped = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const textNodes: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!skipped.has(node.parentElement?.tagName ?? '')) textNodes.push(node.nodeValue ?? '');
    }
    const meta = [...document.querySelectorAll('meta[content]')].map((element) => [
      `meta[${['name', 'property', 'itemprop', 'http-equiv']
        .map((name) => element.getAttribute(name))
        .find(Boolean) ?? 'unnamed'}]`,
      element.getAttribute('content') ?? '',
    ]);
    const structured = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map((element) => element.textContent ?? '');
    const names = [...document.querySelectorAll('[alt], [aria-label], [title], [placeholder]')]
      .flatMap((element) =>
        ['alt', 'aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
      );
    return {
      textNodes: textNodes.join('\n'),
      meta,
      structured: structured.join('\n'),
      names: names.join('\n'),
    };
  });
  return [
    ['title', await page.title()],
    ['visible text', await page.locator('body').innerText()],
    ['text nodes', dom.textNodes],
    ...dom.meta.map(([surface, content]): [string, string] => [surface, content]),
    ['JSON-LD', dom.structured],
    ['accessible names', dom.names],
  ];
}

test.describe('Marketing Site — E2E', () => {

  test('homepage loads with hero heading', async ({ page }) => {
    await page.goto('/');
    expect(new URL(page.url()).origin).toBe('http://127.0.0.1:3000');
    await expect(page.locator('h1, h2, [class*="MuiTypography"]').first()).toBeVisible({ timeout: 15000 });
    const body = await page.textContent('body');
    expect(body).toContain('BrightPath');
  });

  test('homepage links existing users to sign in on the portal', async ({ page }) => {
    await page.goto('/');
    const cta = page.locator('a:has-text("Sign in"), button:has-text("Sign in")');
    await expect(cta.first()).toBeVisible({ timeout: 10000 });
    const href = await cta.first().getAttribute('href');
    expect(href).toBe(
      normalizePortalUrl(process.env.NEXT_PUBLIC_PORTAL_URL),
    );
  });

  test('features page loads', async ({ page }) => {
    await page.goto('/features');
    await page.waitForLoadState('networkidle');
    const title = await page.title();
    expect(title).toContain('BrightPath');
    const body = await page.textContent('body');
    expect(body).toContain('Attendance');
  });

  test('pricing page states early-access terms without published prices', async ({ page }) => {
    await page.goto('/pricing');
    await page.waitForLoadState('networkidle');
    const body = await page.locator('body').innerText();
    expect(body).toContain('Early access');
    expect(body).toContain('agreed directly with each participating school');
    expect(body).toContain('Planned — not yet available');
    expect(body).not.toMatch(/\$\s?\d/);
  });

  test('contact page loads with form', async ({ page }) => {
    await page.goto('/contact');
    await page.waitForLoadState('networkidle');
    const form = page.locator('form, input[type="email"], textarea');
    await expect(form.first()).toBeVisible({ timeout: 10000 });
  });

  test('contact form keeps PII out of the URL when JavaScript is unavailable', async ({ browser }) => {
    const apiBaseUrl = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    let forwardedRequest: { method: string; body: string | null } | undefined;

    await page.route(`${apiBaseUrl}/contact`, async (route) => {
      forwardedRequest = {
        method: route.request().method(),
        body: route.request().postData(),
      };
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });

    await page.goto('/contact');
    await page.locator('input[name="name"]').fill('Native Fallback');
    await page.locator('input[name="email"]').fill('fallback@example.test');
    await page.locator('input[name="schoolName"]').fill('Fallback School');
    await page
      .locator('textarea[name="message"]')
      .fill('Please preserve this private message.');

    const nativeNavigation = page.waitForRequest(
      (request) =>
        request.isNavigationRequest() && request.url() !== page.url(),
    );
    await page.getByRole('button', { name: 'Send Message' }).click();
    const firstRequest = await nativeNavigation;

    expect(firstRequest.method()).toBe('POST');
    expect(new URL(firstRequest.url()).search).toBe('');
    await expect.poll(() => forwardedRequest).toBeDefined();
    expect(forwardedRequest?.method).toBe('POST');
    expect(new URLSearchParams(forwardedRequest?.body ?? '')).toEqual(
      new URLSearchParams({
        name: 'Native Fallback',
        email: 'fallback@example.test',
        schoolName: 'Fallback School',
        message: 'Please preserve this private message.',
      }),
    );

    await context.close();
  });

  test('does not link visitors to unreleased mobile-store listings', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('button', { name: 'Google Play (Planned)' }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Planned for App Store' }),
    ).toBeDisabled();
    await expect(page.getByRole('link', { name: /Google Play/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /App Store/i })).toHaveCount(0);
    await expect(page.getByText('App Store (Planned)')).toHaveCount(1);
  });

  test('describes unreleased mobile capabilities and current web access truthfully', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByText('Native Android and iOS apps are planned and not yet available.'),
    ).toBeVisible();
    await expect(page.getByText(/Join thousands/i)).toHaveCount(0);
    await expect(page.getByText(/What Educators Are Saying/i)).toHaveCount(0);
    await expect(page.getByText('Browser access')).toBeVisible();

    await page.goto('/features');
    await expect(
      page.getByRole('heading', {
        name: 'Native Mobile Apps — Planned',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Offline Mobile — Planned' }),
    ).toBeVisible();

    await page.goto('/pricing');
    await expect(
      page.getByRole('heading', { name: 'Desktop Web Access' }),
    ).toBeVisible();
    await expect(page.getByText('Desktop web browsers')).toBeVisible();
    await expect(
      page.getByText(/needs an internet connection/),
    ).toBeVisible();
    await expect(page.getByText(/99\.9% uptime/i)).toHaveCount(0);
  });

  test('contact form uses the configured API base exactly once and CSP permits it', async ({ page }) => {
    const apiBaseUrl = normalizeApiBaseUrl(
      process.env.NEXT_PUBLIC_API_URL,
    );
    const apiOrigin = new URL(apiBaseUrl).origin;
    let submittedUrl = '';
    let submittedBody: unknown;
    let idempotencyKey = '';

    await page.route(`${apiBaseUrl}/contact`, async (route) => {
      submittedUrl = route.request().url();
      submittedBody = route.request().postDataJSON();
      idempotencyKey =
        route.request().headers()['x-idempotency-key'] ?? '';
      await route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({ accepted: true }),
      });
    });

    const response = await page.goto('/contact');
    const csp = response?.headers()['content-security-policy'] ?? '';
    expect(csp).toContain(`connect-src 'self' ${apiOrigin}`);
    expect(csp).toContain(
      `form-action 'self' ${new URL(normalizePortalUrl(process.env.NEXT_PUBLIC_PORTAL_URL)).origin}`,
    );
    const nonce = csp.match(/script-src[^;]*'nonce-([a-f0-9]{32})'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    const emittedScriptNonces = await page.locator('script').evaluateAll(
      (scripts) => scripts.map((script) => script.nonce),
    );
    expect(emittedScriptNonces.length).toBeGreaterThan(0);
    expect(new Set(emittedScriptNonces)).toEqual(new Set([nonce]));

    const secondResponse = await page.reload();
    const secondCsp = secondResponse?.headers()['content-security-policy'] ?? '';
    const secondNonce = secondCsp.match(
      /script-src[^;]*'nonce-([a-f0-9]{32})'/,
    )?.[1];
    expect(secondNonce).toBeTruthy();
    expect(secondNonce).not.toBe(nonce);

    await page.locator('input[name="name"]').fill('Contract Test');
    await page.locator('input[name="email"]').fill('contract@example.test');
    await page
      .locator('input[name="schoolName"]')
      .fill('BrightPath Test School');
    await page
      .locator('textarea[name="message"]')
      .fill('Please send the product details.');
    await page.getByRole('button', { name: 'Send Message' }).click();

    await expect(page.getByText(/Thank you!/)).toBeVisible();
    expect(submittedUrl).toBe(`${apiBaseUrl}/contact`);
    expect(submittedBody).toEqual({
      name: 'Contract Test',
      email: 'contract@example.test',
      schoolName: 'BrightPath Test School',
      message: 'Please send the product details.',
    });
    expect(idempotencyKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  test('contact form rejects values beyond the canonical API limits', async ({ page }) => {
    const apiBaseUrl = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);
    let requestCount = 0;

    await page.route(`${apiBaseUrl}/contact`, async (route) => {
      requestCount += 1;
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Validation failed' }),
      });
    });

    await page.goto('/contact');
    const name = page.locator('input[name="name"]');
    const schoolName = page.locator('input[name="schoolName"]');
    const message = page.locator('textarea[name="message"]');

    await expect(name).toHaveAttribute('maxlength', '200');
    await expect(schoolName).toHaveAttribute('maxlength', '200');
    await expect(message).toHaveAttribute('maxlength', '1000');

    await name.evaluate((element) => {
      (element as HTMLInputElement).value = 'N'.repeat(201);
    });
    await page.locator('input[name="email"]').fill('limits@example.test');
    await schoolName.evaluate((element) => {
      (element as HTMLInputElement).value = 'S'.repeat(201);
    });
    await message.evaluate((element) => {
      (element as HTMLTextAreaElement).value = 'M'.repeat(1001);
    });
    await page.locator('form').evaluate((form) => {
      form.dispatchEvent(
        new SubmitEvent('submit', { bubbles: true, cancelable: true }),
      );
    });

    await expect(
      page.getByText('Name must be 200 characters or fewer.', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('School name must be 200 characters or fewer.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText('Message must be 1000 characters or fewer.', {
        exact: true,
      }),
    ).toBeVisible();
    expect(requestCount).toBe(0);
  });

  test('reuses one idempotency key when a transport failure is retried', async ({ page }) => {
    const apiBaseUrl = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);
    const keys: string[] = [];
    let attempts = 0;

    await page.route(`${apiBaseUrl}/contact`, async (route) => {
      attempts += 1;
      keys.push(route.request().headers()['x-idempotency-key'] ?? '');
      if (attempts === 1) {
        await route.abort('connectionreset');
        return;
      }
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });

    await page.goto('/contact');
    await page.locator('input[name="name"]').fill('Retry Test');
    await page.locator('input[name="email"]').fill('retry@example.test');
    await page
      .locator('textarea[name="message"]')
      .fill('Please preserve this logical submission.');

    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText(/Something went wrong/)).toBeVisible();
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText(/Thank you!/)).toBeVisible();

    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  test('privacy page loads', async ({ page }) => {
    await page.goto('/privacy');
    await page.waitForLoadState('networkidle');
    const body = await page.textContent('body');
    expect(body).toContain('Privacy');
    expect(body).toContain('BrightPath');
    await expect(page.getByText(/awaiting review by qualified legal counsel/)).toBeVisible();
  });

  test('terms page loads', async ({ page }) => {
    await page.goto('/terms');
    await page.waitForLoadState('networkidle');
    const body = await page.textContent('body');
    expect(body).toContain('Terms');
    expect(body).toContain('BrightPath');
    await expect(page.getByText(/awaiting review by qualified legal counsel/)).toBeVisible();
  });

  test('no brightpath.school references on any page', async ({ page }) => {
    const pages = ['/', '/features', '/pricing', '/contact', '/privacy', '/terms'];
    for (const p of pages) {
      await page.goto(p);
      await page.waitForLoadState('networkidle');
      const body = await page.textContent('body') ?? '';
      expect(body).not.toContain('brightpath.school');
    }
  });

  // INV-TRUTH-028: public copy and metadata claim nothing the draft release
  // profile (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md) does not
  // enable. The closed vocabulary and its per-class controls live in
  // src/lib/public-claims.ts and public-claims.test.ts. Every app route is read
  // including /privacy and /terms, which are placeholders until counsel writes
  // them (docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md). Gate [21]
  // requires this exact title to pass; rename it there too.
  test('public pages make no claim the draft release profile does not support', async ({ page }) => {
    const routes = appRoutes(join(__dirname, '..', 'src', 'app'));
    expect(routes.filter((route) => route.includes('[')), 'dynamic routes need sample paths').toEqual([]);
    expect(routes, 'route discovery').toEqual(
      expect.arrayContaining(['/', '/features', '/pricing', '/contact', '/privacy', '/terms']),
    );
    const checked = [
      ...routes.map((route) => ({ route, status: 200 })),
      { route: '/public-claims-not-found', status: 404 },
    ];
    for (const { route, status } of checked) {
      const response = await page.goto(route);
      await page.waitForLoadState('networkidle');
      expect(response?.status(), `${route} status`).toBe(status);
      for (const [surface, text] of await publicCopy(page)) {
        const claims = findUnsupportedClaims(text).map(
          ({ claimClass, match }) => `${claimClass}: ${match}`,
        );
        expect.soft(claims, `${route} ${surface}`).toEqual([]);
      }
    }
  });

  // INV-TRUTH-028: page.goto renders only the initial state, so the contact
  // form's validation, failure and success text is rendered and read here.
  test('contact form state text makes no claim the draft release profile does not support', async ({ page }) => {
    const apiBaseUrl = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);
    let attempts = 0;
    await page.route(`${apiBaseUrl}/contact`, async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.abort('connectionreset');
        return;
      }
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });
    await page.goto('/contact');
    await page.waitForLoadState('networkidle');
    const scan = async (state: string) => {
      for (const [surface, text] of await publicCopy(page)) {
        const claims = findUnsupportedClaims(text).map(
          ({ claimClass, match }) => `${claimClass}: ${match}`,
        );
        expect.soft(claims, `contact ${state} ${surface}`).toEqual([]);
      }
    };
    await page.locator('form').evaluate((form) => {
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    });
    await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
    await scan('validation');
    await page.locator('input[name="name"]').fill('State Test');
    await page.locator('input[name="email"]').fill('state@example.test');
    await page.locator('textarea[name="message"]').fill('Please read every state of this form.');
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText(/Something went wrong/)).toBeVisible();
    await scan('failure');
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText(/Thank you!/)).toBeVisible();
    await scan('success');
  });

  test('header navigation works', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Click Features link in header nav
    const featuresLink = page.locator('header').getByRole('link', { name: 'Features' });
    await expect(featuresLink).toBeVisible();
    await expect(featuresLink).toHaveAttribute('href', '/features');
    await featuresLink.click();
    await page.waitForURL('**/features', { timeout: 10000 });
    expect(page.url()).toContain('/features');
  });

  test('no console errors on homepage', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') && !e.includes('hydrat')
    );
    expect(realErrors).toHaveLength(0);
  });

  test('security headers present', async ({ page }) => {
    const response = await page.goto('/');
    const headers = response?.headers() ?? {};
    const xFrameOptions = headers['x-frame-options']?.trim().toUpperCase();
    const contentSecurityPolicy = headers['content-security-policy'] ?? '';
    expect(
      xFrameOptions === 'DENY' ||
        /(?:^|;)\s*frame-ancestors\s+'none'(?:;|$)/i.test(contentSecurityPolicy),
    ).toBe(true);
    expect(headers['x-content-type-options']).toBe('nosniff');
  });

  test('404 page works', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
  });
});
