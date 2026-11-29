/**
 * BrightPath Security E2E Tests
 *
 * Tests critical web security controls using Playwright.
 * Covers: XSS injection, CSRF protection, auth bypass, session fixation,
 *         clickjacking (X-Frame-Options), and sensitive data exposure.
 *
 * Run:
 *   pnpm exec playwright test e2e/security.spec.ts
 *   pnpm exec playwright test e2e/security.spec.ts --headed  (visual debugging)
 *
 * Prerequisites:
 *   - Dev server running on APP_URL (default: http://localhost:8080)
 *   - Backend running on API_URL (default: http://localhost:3000)
 */

import { test, expect, request, type Page, type APIRequestContext } from '@playwright/test';
import { requireApi } from './require-api';

const APP_URL = process.env.APP_URL || 'http://localhost:8080';
// `||`, NOT `??`. A GitHub `${{ vars.X }}` for an UNSET repository variable
// expands to the empty string, and `'' ?? fallback` is `''` — which turned
// every absolute API probe below into a request relative to playwright's
// baseURL (the Vite dev server on :8080). Vite answers the SPA html fallback
// with 200, so `requireApi(response)` saw a truthy response and ran the
// security assertions against the wrong server instead of reporting NOT
// VERIFIED. An empty URL is absence, not a value.
const API_URL = process.env.API_URL || 'http://localhost:3000/api/v1';
// ADR-005 / CLAUDE.md rule 3: the portal signs in ONLY through the same-origin
// NestJS web-session BFF (BffWebSessionController POST /auth/web-session/login).
// The name is kept because the static contract in
// security-spec-assertions.check.ts binds the submission helper to it; the
// request it names is now the BFF login, never the provider's /auth/v1/token.
const AUTH_TOKEN_REQUEST = /\/api\/v1\/auth\/web-session\/login(?:\?|$)/;
const BFF_STATUS_REQUEST = /\/api\/v1\/auth\/web-session\/status(?:\?|$)/;
// Any browser call to the identity provider's auth API is a rule-3 violation.
const PROVIDER_AUTH_REQUEST = /\/auth\/v1\/|supabase\.(?:co|in)\//;
// ADR-005 decision 2: the only browser credential is this HttpOnly cookie.
const SESSION_COOKIE = '__Host-bp_session';
const PROVIDER_TOKEN_SHAPE = /access_token|refresh_token|provider_token|sb-[a-z0-9-]+-auth-token|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\./;
// A faulty BFF that echoed the provider's reason must still not reach the UI.
const REVEALING_PROVIDER_ERROR = 'User not found: email does not exist';
const GENERIC_LOGIN_ERROR = 'Invalid email or password';

/** What page script can read: script-visible cookies, Web Storage and the rendered DOM. */
async function scriptReadableState(page: Page): Promise<{ stored: string; dom: string }> {
  return page.evaluate(() => {
    const dump = (s: Storage) =>
      Array.from({ length: s.length }, (_, i) => `${s.key(i)}=${s.getItem(s.key(i) ?? '')}`).join(';');
    return {
      stored: [document.cookie, dump(window.localStorage), dump(window.sessionStorage)].join('|'),
      dom: document.documentElement.outerHTML,
    };
  });
}

async function requireAuthForm(page: Page) {
  await page.goto(`${APP_URL}/auth`, { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/auth(?:[/?#]|$)/);

  const emailInput = page.locator('#email-login');
  const passwordInput = page.locator('#password');
  const submitButton = page.getByRole('button', { name: /^sign in$/i });

  // These are preconditions, not optional conveniences. A blank app shell or
  // a broken /auth route must fail every form-backed security assertion.
  await expect(emailInput).toBeVisible();
  await expect(emailInput).toHaveAccessibleName('Email');
  await expect(passwordInput).toBeVisible();
  await expect(passwordInput).toHaveAccessibleName('Password');
  await expect(submitButton).toBeVisible();
  return { emailInput, passwordInput, submitButton };
}

async function submitRejectedAuthForm(page: Page, email: string, password: string) {
  let interceptedRequests = 0;
  const providerCalls: string[] = [];
  page.on('request', (sent) => {
    if (PROVIDER_AUTH_REQUEST.test(sent.url())) providerCalls.push(sent.url());
  });
  // No backend runs in gate [32]: the BFF answers are fulfilled here. Anonymous
  // status is the server's "no session" answer (BffWebSessionController GET status).
  await page.route(BFF_STATUS_REQUEST, (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'AUTH.SESSION.ABSENT' }),
    })
  );
  await page.route(AUTH_TOKEN_REQUEST, async (route) => {
    interceptedRequests += 1;
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'user_not_found',
        message: REVEALING_PROVIDER_ERROR,
        msg: REVEALING_PROVIDER_ERROR,
      }),
    });
  });

  const { emailInput, passwordInput, submitButton } = await requireAuthForm(page);
  await emailInput.fill(email);
  await passwordInput.fill(password);
  await expect(emailInput).toHaveValue(email);

  const submittedRequest = page.waitForRequest(AUTH_TOKEN_REQUEST);
  await submitButton.click();
  const request = await submittedRequest;

  expect(request.method()).toBe('POST');
  expect(request.postDataJSON()).toMatchObject({ email, password });
  // Same-origin BFF call carrying no bearer: browser JS holds no provider token.
  expect(new URL(request.url()).origin).toBe(new URL(APP_URL).origin);
  expect(await request.headerValue('authorization')).toBeNull();
  expect(interceptedRequests).toBe(1);
  await expect(page.getByText(GENERIC_LOGIN_ERROR, { exact: true })).toBeVisible();
  await expect(page.getByText(REVEALING_PROVIDER_ERROR, { exact: false })).toHaveCount(0);
  await expect(page).toHaveURL(/\/auth(?:[/?#]|$)/);
  // A refused credential creates no session and leaves nothing token-shaped
  // (or the typed password) where page script could read it.
  expect(providerCalls, 'the portal must never call the identity provider').toEqual([]);
  const cookies = await page.context().cookies(APP_URL);
  expect(cookies.map((c) => c.name)).not.toContain(SESSION_COOKIE);
  const readable = await scriptReadableState(page);
  expect(readable.stored).not.toMatch(PROVIDER_TOKEN_SHAPE);
  expect(readable.dom).not.toMatch(PROVIDER_TOKEN_SHAPE);
  expect(readable.stored).not.toContain(password);
  return { emailInput };
}

// ---------------------------------------------------------------------------
// 1. XSS — Reflected and Stored Injection in Form Inputs
// ---------------------------------------------------------------------------
test.describe('XSS Prevention', () => {
  const XSS_VECTORS = [
    '<script>window.__xss_triggered=true</script>@test.invalid',
    '"><img src=x onerror="window.__xss_triggered=true">@test.invalid',
    "';window.__xss_triggered=true;//@test.invalid",
    '<svg onload="window.__xss_triggered=true">@test.invalid',
    'javascript:window.__xss_triggered=true@test.invalid',
  ];

  for (const payload of XSS_VECTORS) {
    test(`Auth submission treats XSS vector as inert input: ${payload.slice(0, 40)}`, async ({
      page,
    }) => {
      // Track if any JS from our payload executes
      await page.addInitScript(() => {
        (window as Window & { __xss_triggered?: boolean }).__xss_triggered = false;
      });

      const { emailInput } = await submitRejectedAuthForm(page, payload, 'XssProbePassword123!');

      // The claim is deliberately narrow: the production form submitted the
      // exact hostile value, rendered only the generic rejection, preserved
      // it as input text, and did not interpret it as markup/script.
      await expect(emailInput).toHaveValue(payload);

      // Verify XSS did not execute
      const xssTriggered = await page.evaluate(
        () => (window as Window & { __xss_triggered?: boolean }).__xss_triggered ?? false
      );
      expect(xssTriggered, `XSS payload executed: ${payload}`).toBe(false);
    });
  }

  test('Content-Type is application/json for API responses (prevents MIME sniffing XSS)', async ({
    request: req,
  }: {
    request: APIRequestContext;
  }) => {
    const response = await req.get(`${API_URL}/health`).catch(() => null);
    if (!requireApi(response, test.info().title)) return;
    const contentType = response.headers()['content-type'] ?? '';
    expect(contentType).toContain('application/json');
  });
});

// ---------------------------------------------------------------------------
// 2. CSRF Protection
// ---------------------------------------------------------------------------
test.describe('CSRF Protection', () => {
  test('State-changing requests without auth are rejected', async ({ request: req }) => {
    // Without a valid JWT, POST mutations must return 401 (never 200/201)
    const endpoints = [
      { method: 'POST', path: '/students' },
      { method: 'POST', path: '/staff' },
      { method: 'PATCH', path: '/students/00000000-0000-0000-0000-000000000001' },
      { method: 'DELETE', path: '/students/00000000-0000-0000-0000-000000000001' },
      // ADR-005 decision 6: the BFF session mutations need the cookie AND the
      // session-bound X-BP-CSRF value; this request carries neither.
      { method: 'POST', path: '/auth/web-session/refresh' },
      { method: 'POST', path: '/auth/web-session/logout' },
    ];

    for (const { method, path } of endpoints) {
      const response = await req
        .fetch(`${API_URL}${path}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({ test: 'csrf-probe' }),
          failOnStatusCode: false,
        })
        .catch(() => null);

      // A bare `continue` used to sit here. Nothing listens on API_URL in any
      // CI job — playwright.config only starts the Vite server on 8080 and no
      // workflow sets API_URL — so all four probes fell straight through
      // without ever reaching their expect(), and Playwright reported this
      // auth-bypass test as PASSED on the production-deploy path. Route it
      // through the same guard every other API probe in this file uses: an
      // unreachable API is reported as NOT VERIFIED, or fails outright under
      // E2E_REQUIRE_API. If the first probe cannot reach the API none of the
      // others can either, so abandoning the whole test is the honest result.
      if (!requireApi(response, test.info().title)) return;

      expect(
        [401, 403],
        `${method} ${path} should require auth (got ${response.status()})`
      ).toContain(response.status());
    }
  });

  test('Cross-origin request to API returns no auth cookie (SameSite enforcement)', async ({
    context,
  }) => {
    // Create a page that simulates an attacker origin
    const attackPage = await context.newPage();
    await attackPage.setExtraHTTPHeaders({ Origin: 'https://evil-site.example.com' });

    // The retired /auth/login route no longer exists; the portal's only login is
    // the BFF web-session route (BffWebSessionController POST login).
    const response = await attackPage.request
      .post(`${API_URL}/auth/web-session/login`, {
        data: { email: 'csrf@test.invalid', password: 'wrong' },
        failOnStatusCode: false,
      })
      .catch(() => null);

    if (!response) {
      // Close the page BEFORE the guard: requireApi throws under
      // E2E_REQUIRE_API, which would otherwise leak this browser context.
      await attackPage.close();
      requireApi(response, test.info().title);
      return;
    }

    const corsHeader = response.headers()['access-control-allow-origin'] ?? '';
    expect(corsHeader, 'Evil origin must not be granted CORS access').not.toContain(
      'evil-site.example.com'
    );
    // A cross-origin, wrong-password login must not mint the session cookie.
    expect(response.status(), 'a cross-origin wrong-password login must be refused').toBeGreaterThanOrEqual(400);
    expect(response.headers()['set-cookie'] ?? '').not.toContain('__Host-bp_session=');

    await attackPage.close();
  });
});

// ---------------------------------------------------------------------------
// 3. Authentication Bypass Attempts
// ---------------------------------------------------------------------------
test.describe('Authentication Bypass', () => {
  const PROTECTED_ROUTES = ['/admin/dashboard', '/finance/dashboard', '/staff', '/teacher/home'];

  for (const route of PROTECTED_ROUTES) {
    test(`Unauthenticated access to ${route} is redirected`, async ({ page }) => {
      // Navigate to root first to clear storage on the correct origin
      await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => {
        try {
          window.localStorage.clear();
        } catch {
          /* ignore */
        }
        try {
          window.sessionStorage.clear();
        } catch {
          /* ignore */
        }
      });
      await page.context().clearCookies();

      // Navigate to protected route and wait for Supabase session check + redirect
      await page.goto(`${APP_URL}${route}`, {
        waitUntil: 'domcontentloaded',
        timeout: 10000,
      });
      await page.waitForTimeout(3000);

      const finalUrl = page.url();
      const parsedUrl = new URL(finalUrl);

      // The app redirects unauthenticated users to / (landing) or /auth
      const isRedirectedAway = !parsedUrl.pathname.startsWith(route);

      expect(
        isRedirectedAway,
        `${route} is accessible without authentication (URL: ${finalUrl})`
      ).toBe(true);
    });
  }

  test('JWT with forged "admin" role claim is rejected by API', async ({ request: req }) => {
    // Craft a plausible-looking but unsigned JWT (header.payload.invalidsig)
    const fakeHeader = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const fakePayload = btoa(
      JSON.stringify({ sub: 'attacker', role: 'platform_admin', iat: Date.now() })
    );
    const fakeJwt = `${fakeHeader}.${fakePayload}.invalidsignature`;

    const response = await req
      .get(`${API_URL}/students`, {
        headers: { Authorization: `Bearer ${fakeJwt}` },
        failOnStatusCode: false,
      })
      .catch(() => null);

    if (!requireApi(response, test.info().title)) return;

    expect([401, 403], `Forged JWT should be rejected (got ${response.status()})`).toContain(
      response.status()
    );
  });

  test('Expired JWT is rejected', async ({ request: req }) => {
    // Craft a JWT with an expired exp claim
    const fakeHeader = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const fakePayload = btoa(
      JSON.stringify({
        sub: 'test-user',
        exp: Math.floor(Date.now() / 1000) - 3600, // 1 hour in the past
        iat: Math.floor(Date.now() / 1000) - 7200,
      })
    );
    const expiredJwt = `${fakeHeader}.${fakePayload}.invalidsignature`;

    const response = await req
      .get(`${API_URL}/students`, {
        headers: { Authorization: `Bearer ${expiredJwt}` },
        failOnStatusCode: false,
      })
      .catch(() => null);

    if (!requireApi(response, test.info().title)) return;

    expect([401, 403], `Expired JWT should be rejected (got ${response.status()})`).toContain(
      response.status()
    );
  });
});

// ---------------------------------------------------------------------------
// 4. Session Fixation
// ---------------------------------------------------------------------------
test.describe('Session Fixation', () => {
  test('Session tokens are not reflected from request parameters', async ({ page }) => {
    // Attempt to fix a session by injecting a token via URL or cookie
    const INJECTED_SESSION = 'attacker-fixed-session-value-abc123';

    await page.context().addCookies([
      {
        name: 'session',
        value: INJECTED_SESSION,
        url: APP_URL,
      },
    ]);

    await page.goto(`${APP_URL}/auth`, { waitUntil: 'domcontentloaded' });

    // ADR-005: the only portal session credential is the server-minted,
    // HttpOnly `__Host-bp_session` cookie. Page script never creates or reads
    // it, so an attacker-planted cookie cannot be promoted into a session by
    // the client: the app must not derive any auth cookie from it.
    const cookies = await page.context().cookies(APP_URL);

    // Check that the app does not rely on any session-based auth cookie.
    // If the only 'session' cookie is our injected one, that means the app
    // did not create or consume it — JWT-based auth is inherently resistant
    // to session fixation.
    const authCookies = cookies.filter(
      (c) => (c.name.includes('auth') || c.name.includes('token')) && c.value !== INJECTED_SESSION
    );

    // The app should not have set any auth-related cookies from the injected session
    expect(
      authCookies.length,
      'App should not create auth cookies from an injected session cookie'
    ).toBe(0);
    // No client-minted BFF session cookie and none visible to page script.
    expect(cookies.map((c) => c.name)).not.toContain(SESSION_COOKIE);
    expect(await page.evaluate(() => document.cookie)).not.toContain(SESSION_COOKIE);
  });
});

// ---------------------------------------------------------------------------
// 5. Clickjacking — X-Frame-Options / CSP frame-ancestors
// ---------------------------------------------------------------------------
test.describe('Clickjacking Prevention', () => {
  test('App cannot be embedded in an iframe (X-Frame-Options)', async ({ page }) => {
    const response = await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });

    if (!response) {
      // skip-ledger: audit-S1
      test.skip(true, 'App not reachable — skipping');
      return;
    }

    const xFrameOptions = response.headers()['x-frame-options'] ?? '';
    const csp = response.headers()['content-security-policy'] ?? '';

    const hasXFrameDeny = /DENY|SAMEORIGIN/i.test(xFrameOptions);
    const hasCspFrameAncestors = /frame-ancestors/i.test(csp);

    expect(
      hasXFrameDeny || hasCspFrameAncestors,
      `Neither X-Frame-Options nor CSP frame-ancestors set. ` +
        `X-Frame-Options="${xFrameOptions}", CSP frame-ancestors present: ${hasCspFrameAncestors}`
    ).toBe(true);
  });

  test('API endpoint returns X-Frame-Options: DENY', async ({ request: req }) => {
    const response = await req
      .get(`${API_URL}/health`, { failOnStatusCode: false })
      .catch(() => null);

    if (!requireApi(response, test.info().title)) return;

    const xFrameOptions = response.headers()['x-frame-options'] ?? '';
    expect(xFrameOptions.toUpperCase(), 'API should not be embeddable in iframes').toContain(
      'DENY'
    );
  });
});

// ---------------------------------------------------------------------------
// 6. Sensitive Data Exposure
// ---------------------------------------------------------------------------
test.describe('Sensitive Data Exposure', () => {
  test('Generic invalid-credentials response does not reveal whether an account exists', async ({
    page,
  }) => {
    const submittedEmail = 'nonexistent-user@test.invalid';
    const submittedPassword = 'WrongPassword123!';
    await submitRejectedAuthForm(page, submittedEmail, submittedPassword);

    const pageText = ((await page.textContent('body')) ?? '').toLowerCase();

    // The error message must NOT confirm whether the email account exists
    const USER_ENUMERATION_PHRASES = [
      'email not found',
      'user not found',
      'no account with that email',
      'email does not exist',
      "we couldn't find an account",
    ];

    for (const phrase of USER_ENUMERATION_PHRASES) {
      expect(
        pageText,
        `Error message reveals account existence (phrase: "${phrase}")`
      ).not.toContain(phrase);
    }
  });

  test('Error pages do not expose stack traces in production', async ({ page }) => {
    // Navigate to a guaranteed 404 URL
    await page.goto(`${APP_URL}/this-route-does-not-exist-at-all`, {
      waitUntil: 'domcontentloaded',
    });

    const bodyText = ((await page.textContent('body')) ?? '').toLowerCase();
    const STACK_TRACE_INDICATORS = [
      'at object.<anonymous>',
      'at module.exports',
      'node_modules',
      'dist/main.js',
      '/backend/src/',
      'error: cannot',
    ];

    for (const indicator of STACK_TRACE_INDICATORS) {
      expect(
        bodyText,
        `Stack trace exposed on error page (indicator: "${indicator}")`
      ).not.toContain(indicator);
    }
  });

  test('API /health endpoint does not expose internal version or DB connection strings', async ({
    request: req,
  }) => {
    const response = await req
      .get(`${API_URL}/health`, { failOnStatusCode: false })
      .catch(() => null);

    if (!requireApi(response, test.info().title)) return;

    const body = await response.text();
    const SENSITIVE_PATTERNS = [
      /postgresql:\/\//i,
      /redis:\/\//i,
      /mongodb:\/\//i,
      /password[:=]/i,
      /secret[:=]/i,
    ];

    for (const pattern of SENSITIVE_PATTERNS) {
      expect(body, `Health endpoint exposes sensitive info matching: ${pattern}`).not.toMatch(
        pattern
      );
    }
  });
});

// ---------------------------------------------------------------------------
// 7. Security Headers — Full Check via Playwright
// ---------------------------------------------------------------------------
test.describe('Security Headers via Browser', () => {
  test('App response includes essential security headers', async ({ page }) => {
    const response = await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });

    if (!response) {
      // skip-ledger: audit-S1
      test.skip(true, 'App not reachable — skipping');
      return;
    }

    const headers = response.headers();

    // Content-Type must not be missing (prevents MIME sniffing)
    expect(headers['content-type'] ?? '').toBeTruthy();

    // X-Content-Type-Options must be PRESENT, then must say nosniff. The old
    // form only checked the value `if (xContentType)`, which meant deleting
    // the header outright — the one regression this test exists to catch —
    // left it green. Both the Vite dev middleware (vite.config.ts
    // security-headers plugin) and vercel.json set this header, so its
    // absence is a real defect rather than an environment quirk.
    const xContentType = headers['x-content-type-options'];
    expect(
      xContentType,
      'X-Content-Type-Options is missing — responses can be MIME-sniffed'
    ).toBeTruthy();
    expect((xContentType ?? '').toLowerCase()).toContain('nosniff');
  });
});
