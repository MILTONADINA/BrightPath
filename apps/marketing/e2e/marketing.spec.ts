import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { normalizeApiBaseUrl, normalizePortalUrl } from '../src/lib/constants';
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
      `meta[${
        ['name', 'property', 'itemprop', 'http-equiv']
          .map((name) => element.getAttribute(name))
          .find(Boolean) ?? 'unnamed'
      }]`,
      element.getAttribute('content') ?? '',
    ]);
    const structured = [...document.querySelectorAll('script[type="application/ld+json"]')].map(
      (element) => element.textContent ?? ''
    );
    const names = [
      ...document.querySelectorAll('[alt], [aria-label], [title], [placeholder]'),
    ].flatMap((element) =>
      ['alt', 'aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? '')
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
    await expect(page.locator('h1, h2, [class*="MuiTypography"]').first()).toBeVisible({
      timeout: 15000,
    });
    const body = await page.textContent('body');
    expect(body).toContain('BrightPath');
  });

  test('homepage links existing users to sign in on the portal', async ({ page }) => {
    await page.goto('/');
    const cta = page.locator('a:has-text("Sign in"), button:has-text("Sign in")');
    await expect(cta.first()).toBeVisible({ timeout: 10000 });
    const href = await cta.first().getAttribute('href');
    expect(href).toBe(normalizePortalUrl(process.env.NEXT_PUBLIC_PORTAL_URL));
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

  // LB-08 interim Option A: the contact form is paused and removed from the
  // release build, so the page is static and email is the only contact path.
  test('contact page has no form and offers only an email link', async ({ page }) => {
    await page.goto('/contact');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Contact Us' })).toBeVisible();
    await expect(page.locator('form, input, textarea, select, button[type="submit"]')).toHaveCount(
      0
    );
    const mailto = page.locator('main a[href^="mailto:"], a[href^="mailto:"]');
    await expect(mailto.first()).toBeVisible();
  });

  test('contact page makes no request to the API', async ({ page }) => {
    const apiOrigin = new URL(normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL)).origin;
    const apiRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().startsWith(apiOrigin))
        apiRequests.push(`${request.method()} ${request.url()}`);
    });
    await page.goto('/contact');
    await page.waitForLoadState('networkidle');
    expect(apiRequests).toEqual([]);
  });

  test('contact page server HTML carries no form markup', async ({ page }) => {
    const response = await page.request.get('/contact');
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).not.toMatch(/<form[\s>]/i);
    expect(html).not.toMatch(/<(?:input|textarea)[\s>]/i);
  });

  test('footer links to the contact page without a form label', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('footer');
    await expect(footer.getByRole('link', { name: 'Contact page' })).toHaveAttribute(
      'href',
      '/contact'
    );
    await expect(footer.getByText('Contact Form')).toHaveCount(0);
  });

  test('does not link visitors to unreleased mobile-store listings', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('button', { name: 'Google Play (Planned)' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Planned for App Store' })).toBeDisabled();
    await expect(page.getByRole('link', { name: /Google Play/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /App Store/i })).toHaveCount(0);
    await expect(page.getByText('App Store (Planned)')).toHaveCount(1);
  });

  test('describes unreleased mobile capabilities and current web access truthfully', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByText('Native Android and iOS apps are planned and not yet available.')
    ).toBeVisible();
    await expect(page.getByText(/Join thousands/i)).toHaveCount(0);
    await expect(page.getByText(/What Educators Are Saying/i)).toHaveCount(0);
    await expect(page.getByText('Browser access')).toBeVisible();

    await page.goto('/features');
    await expect(
      page.getByRole('heading', {
        name: 'Native Mobile Apps — Planned',
      })
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Offline Mobile — Planned' })).toBeVisible();

    await page.goto('/pricing');
    await expect(page.getByRole('heading', { name: 'Desktop Web Access' })).toBeVisible();
    await expect(page.getByText('Desktop web browsers')).toBeVisible();
    await expect(page.getByText(/needs an internet connection/)).toBeVisible();
    await expect(page.getByText(/99\.9% uptime/i)).toHaveCount(0);
  });

  test('contact page CSP is nonce-based and permits the configured API origin', async ({
    page,
  }) => {
    const apiOrigin = new URL(normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL)).origin;
    const response = await page.goto('/contact');
    const csp = response?.headers()['content-security-policy'] ?? '';
    expect(csp).toContain(`connect-src 'self' ${apiOrigin}`);
    expect(csp).toContain(
      `form-action 'self' ${new URL(normalizePortalUrl(process.env.NEXT_PUBLIC_PORTAL_URL)).origin}`
    );
    const nonce = csp.match(/script-src[^;]*'nonce-([a-f0-9]{32})'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    const emittedScriptNonces = await page
      .locator('script')
      .evaluateAll((scripts) => scripts.map((script) => script.nonce));
    expect(emittedScriptNonces.length).toBeGreaterThan(0);
    expect(new Set(emittedScriptNonces)).toEqual(new Set([nonce]));
  });

  test('contact page CSP nonce differs on every request', async ({ page }) => {
    const nonceOf = (csp: string) => csp.match(/script-src[^;]*'nonce-([a-f0-9]{32})'/)?.[1];
    const first = await page.goto('/contact');
    const second = await page.reload();
    const a = nonceOf(first?.headers()['content-security-policy'] ?? '');
    const b = nonceOf(second?.headers()['content-security-policy'] ?? '');
    expect(a).toBeTruthy();
    expect(b).toBeTruthy();
    expect(b).not.toBe(a);
  });

  test('privacy page loads', async ({ page }) => {
    await page.goto('/privacy');
    await page.waitForLoadState('networkidle');
    const body = await page.textContent('body');
    expect(body).toContain('Privacy');
    expect(body).toContain('BrightPath');
    await expect(
      page.getByText(
        /This page is being updated; contact us at the address listed on the contact page\./
      )
    ).toBeVisible();
  });

  test('terms page loads', async ({ page }) => {
    await page.goto('/terms');
    await page.waitForLoadState('networkidle');
    const body = await page.textContent('body');
    expect(body).toContain('Terms');
    expect(body).toContain('BrightPath');
    await expect(
      page.getByText(
        /This page is being updated; contact us at the address listed on the contact page\./
      )
    ).toBeVisible();
  });

  test('no brightpath.school references on any page', async ({ page }) => {
    const pages = ['/', '/features', '/pricing', '/contact', '/privacy', '/terms'];
    for (const p of pages) {
      await page.goto(p);
      await page.waitForLoadState('networkidle');
      const body = (await page.textContent('body')) ?? '';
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
  test('public pages make no claim the draft release profile does not support', async ({
    page,
  }) => {
    const routes = appRoutes(join(__dirname, '..', 'src', 'app'));
    expect(
      routes.filter((route) => route.includes('[')),
      'dynamic routes need sample paths'
    ).toEqual([]);
    expect(routes, 'route discovery').toEqual(
      expect.arrayContaining(['/', '/features', '/pricing', '/contact', '/privacy', '/terms'])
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
          ({ claimClass, match }) => `${claimClass}: ${match}`
        );
        expect.soft(claims, `${route} ${surface}`).toEqual([]);
      }
    }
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
    const realErrors = errors.filter((e) => !e.includes('ResizeObserver') && !e.includes('hydrat'));
    expect(realErrors).toHaveLength(0);
  });

  // INV-SEC-085; feature 79 FR-009/FR-010. Exercise Next's production
  // responses and client navigation, not just the CSP string builder.
  for (const route of ['/', '/features', '/pricing', '/contact', '/privacy', '/terms']) {
    test(`production CSP admits only nonce-bound framework scripts: ${route}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && /hydrat/i.test(message.text()))
          errors.push(message.text());
      });
      await page.addInitScript(() => {
        const violations: string[] = [];
        Object.defineProperty(window, '__n08CspViolations', { value: violations });
        document.addEventListener('securitypolicyviolation', (event) => {
          violations.push(`${event.disposition}:${event.effectiveDirective}`);
        });
      });
      const response = await page.goto(route);
      await page.waitForLoadState('networkidle');
      expect(response?.status(), route).toBe(200);
      const csp = response?.headers()['content-security-policy'] ?? '';
      const directives = new Map(
        csp.split(';').map((part) => {
          const [name, ...sources] = part.trim().split(/\s+/);
          return [name, sources];
        })
      );
      const nonce = csp.match(/script-src[^;]*'nonce-([a-f0-9]{32})'/)?.[1];
      expect(nonce, `${route} request nonce`).toBeTruthy();
      expect(directives.get('script-src'), `${route} script ceiling`).toEqual([
        "'self'",
        `'nonce-${nonce}'`,
        "'strict-dynamic'",
      ]);
      expect(directives.get('frame-src'), `${route} unused embed origins`).toEqual(["'self'"]);
      expect(directives.get('frame-ancestors'), `${route} frame denial`).toEqual(["'none'"]);
      const scripts = await page
        .locator('script')
        .evaluateAll((elements) => elements.map((script) => script.nonce));
      expect(scripts.length, `${route} emitted scripts`).toBeGreaterThan(0);
      expect(new Set(scripts), `${route} nonce binding`).toEqual(new Set([nonce]));
      expect(
        await page.evaluate(
          () => (window as Window & { __n08CspViolations: string[] }).__n08CspViolations
        ),
        `${route} browser policy violations`
      ).toEqual([]);
      expect(errors, 'runtime and hydration errors').toEqual([]);
    });
  }

  test('production CSP preserves hydrated client navigation', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && /hydrat/i.test(message.text())) errors.push(message.text());
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() =>
      document.documentElement.setAttribute('data-n08-document', 'hydrated')
    );
    await page.locator('header').getByRole('link', { name: 'Features' }).click();
    await page.waitForURL('**/features');
    await expect(page.locator('html')).toHaveAttribute('data-n08-document', 'hydrated');
    expect(errors, 'runtime and hydration errors').toEqual([]);
  });

  // Feature 79 FR-009/FR-012: nonce-bearing HTML must not be shared-cached,
  // and an absent referrer policy is not evidence of the required header.
  for (const boundary of ['cache', 'referrer']) {
    test(`production HTML carries ${boundary} policy on nonce responses`, async ({ request }) => {
      for (const route of [
        '/',
        '/features',
        '/pricing',
        '/contact',
        '/privacy',
        '/terms',
        '/n08-not-found',
      ]) {
        const response = await request.get(route);
        expect(response.status(), `${route} status`).toBe(route === '/n08-not-found' ? 404 : 200);
        const headers = response.headers();
        if (boundary === 'cache') {
          expect(headers['cache-control'], `${route} nonce HTML cache control`).toMatch(
            /(?:^|,)\s*no-store(?:\s*,|$)/i
          );
        } else {
          expect(headers['referrer-policy'], `${route} explicit referrer policy`).toBeDefined();
          expect([
            'no-referrer',
            'same-origin',
            'strict-origin',
            'strict-origin-when-cross-origin',
          ]).toContain(headers['referrer-policy']);
        }
      }
    });
  }

  test('security headers present', async ({ page }) => {
    const response = await page.goto('/');
    const headers = response?.headers() ?? {};
    const xFrameOptions = headers['x-frame-options']?.trim().toUpperCase();
    const contentSecurityPolicy = headers['content-security-policy'] ?? '';
    expect(
      xFrameOptions === 'DENY' ||
        /(?:^|;)\s*frame-ancestors\s+'none'(?:;|$)/i.test(contentSecurityPolicy)
    ).toBe(true);
    expect(headers['x-content-type-options']).toBe('nosniff');
  });

  test('404 page works', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
  });
});
