import { randomBytes } from 'node:crypto';
import { test, expect, credentialsOf } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import {
  expectBffSessionContract,
  readSessionRoles,
  SESSION_COOKIE,
  submitSignInForm,
  watchProviderCalls,
} from './list-a-recovery-helpers';
import type { BrowserContext, Page, Response } from '@playwright/test';
import { observeSignIn, waitForSignInLanding } from './sign-in-readiness';
import { declarePrincipalBindingJourneys } from './list-a-principal-binding';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A rows 5, 7 and 8 (FIRST_SCHOOL_PORTAL_V1.md:91, :93, :94): password sign-in through
 * the BFF, the BFF session it creates, and the single-owner refresh of that session. Real portal, real BFF, real
 * provider behind it; the principal is seed.sh's teacher, whose seed has no enrolled factor.
 *
 * Specs:
 *  - BP-IDENTITY-PASSWORD-001, feature 05 FR-002: authenticate through the provider password ceremony; unknown and
 *    rejected subjects get identity-opaque outcomes. The portal speaks only to /api/v1/auth/web-session/* (ADR-005).
 *  - BP-SESSION-CREATE-001, feature 42 FR-006/FR-007: a session only after the ceremony; the browser holds only the
 *    opaque `__Host-bp_session` cookie (Secure, HttpOnly, Path=/, no Domain) and a session-bound CSRF proof; no
 *    provider token reaches the browser.
 *  - BP-SESSION-REFRESH-001, feature 42 FR-012/FR-014: refresh rotates the one session handle (the old handle is
 *    dead) and the portal exposes only the cookie and CSRF contract through refresh and business traffic.
 *
 * How the refresh is reached: the portal refreshes only when a business read answers 401 (backend-api-client.ts
 * cookieSession.refreshSession, then one retry). The provider access token outlives a journey, so ONE answer of the
 * tenant config read (GET /organization/config/detailed, which every load sends through backendApi) is replaced by
 * a 401, exactly what an expired access token yields. Everything after it is real: the portal's own single-flight
 * POST /auth/web-session/refresh against the BFF, the rotated cookie, and the retried read answered 200 by the
 * backend. Nothing else is stubbed.
 *
 * Sign-in budget (FR-002, 5 per identifier per 900 s): this file spends two teacher attempts (one wrong password,
 * one sign-in) and one attempt on an address no account has. One serial describe, one browser context.
 */
const RUN = `${Date.now().toString(36)}${randomBytes(2).toString('hex')}`;
const UNKNOWN_EMAIL = `e2e-nobody-${RUN}@example.org`;
const WRONG_PASSWORD = `Wrong-${RUN}-pass!9`;
const LOGIN_PATH = '/api/v1/auth/web-session/login';
const REFRESH_PATH = '/api/v1/auth/web-session/refresh';
const CONFIG_READ = '/api/v1/organization/config/detailed';

const pathOf = (response: Response) => new URL(response.url()).pathname;

/** The one identity-opaque refusal the sign-in page shows (toast or alert), whitespace-normalised. */
async function signInRefusal(page: Page): Promise<string> {
  const feedback = page.locator('[data-sonner-toast], li[role="status"], [role="alert"]');
  await expect(feedback.first()).toBeVisible({ timeout: 15_000 });
  return (await feedback.allInnerTexts()).join(' ').replace(/\s+/g, ' ').trim();
}

/** Submits the sign-in form and returns the BFF login answer. */
async function signIn(page: Page, email: string, password: string): Promise<Response> {
  const answered = page.waitForResponse(
    (r) => r.request().method() === 'POST' && pathOf(r) === LOGIN_PATH,
    {
      timeout: 30_000,
    }
  );
  await submitSignInForm(page, email, password);
  return answered;
}

/**
 * The session status the cookie carries, read by a same-origin browser request (no credential is printed). The
 * principal's `role` there is the provider's session role, not a school role; the school role is read from
 * GET /auth/roles (readSessionRoles).
 */
async function sessionStatus(
  page: Page
): Promise<{ status: number; principal: boolean; tenantBound: boolean; tokenFields: boolean }> {
  return page.evaluate(async () => {
    const response = await fetch('/api/v1/auth/web-session/status', { credentials: 'same-origin' });
    const text = await response.text();
    let principal = false;
    let tenantBound = false;
    try {
      type Principal = { userId?: unknown; tenantId?: unknown };
      const body = JSON.parse(text) as { data?: { principal?: Principal }; principal?: Principal };
      const found = body.data?.principal ?? body.principal;
      principal = typeof found?.userId === 'string';
      tenantBound = typeof found?.tenantId === 'string';
    } catch {
      principal = false;
    }
    return {
      status: response.status,
      principal,
      tenantBound,
      tokenFields: /access_token|refresh_token|provider_token/i.test(text),
    };
  });
}

const sessionCookieValue = async (context: BrowserContext) =>
  (await context.cookies()).find((cookie) => cookie.name === SESSION_COOKIE)?.value ?? null;

declareListAJourney('password sign-in, BFF session creation and refresh', ['teacher'], {}, () =>
  test.describe
    .serial('list A session journeys: password sign-in, session creation and refresh', () => {
    let context: BrowserContext | null = null;
    let page: Page | null = null;
    let providerCalls: string[] = [];
    let unknownText = '';
    let unknownStatus = 0;
    let diagnostic: ReturnType<typeof observeSignIn> | undefined;
    const live = (): Page => {
      if (!page) throw new Error('the sign-in journey opened no session');
      return page;
    };

    test.afterAll(async () => {
      await diagnostic?.stop();
      await context?.close();
    });

    test('BP-IDENTITY-PASSWORD-001: an unknown address gets an identity-opaque refusal and no session', async ({
      browser,
      baseURL,
    }) => {
      context = await browser.newContext({ baseURL });
      page = await context.newPage();
      providerCalls = watchProviderCalls(page);
      diagnostic = observeSignIn(page, 'teacher-session');

      const unknown = await signIn(page, UNKNOWN_EMAIL, WRONG_PASSWORD);
      expect(unknown.status()).toBe(401);
      unknownStatus = unknown.status();
      unknownText = await signInRefusal(page);
      expect(
        await sessionCookieValue(context),
        'a refused sign-in sets no session cookie'
      ).toBeNull();
    });

    test('BP-IDENTITY-PASSWORD-001: a wrong password gets the same refusal and no session', async () => {
      const current = live();
      const rejected = await signIn(current, credentialsOf('teacher').email, WRONG_PASSWORD);
      expect(rejected.status()).toBe(unknownStatus);
      expect(await signInRefusal(current)).toBe(unknownText);
      expect(unknownText).not.toMatch(/not found|no account|does not exist|disabled|locked/i);
      expect(await sessionCookieValue(current.context())).toBeNull();
      expect(new URL(current.url()).pathname).toMatch(/^\/auth/);
    });

    test('BP-IDENTITY-PASSWORD-001: the teacher password signs in through the BFF only', async () => {
      const teacher = credentialsOf('teacher');
      const accepted = await signIn(live(), teacher.email, teacher.password);
      expect(accepted.status()).toBe(200);
      expect(
        /access_token|refresh_token|provider_token/i.test(await accepted.text()),
        'no provider token in the login answer'
      ).toBe(false);
      diagnostic?.stage('password-accepted');
      expect(providerCalls, 'the portal must never call the identity provider').toEqual([]);
    });

    test('BP-IDENTITY-PASSWORD-001: the accepted password reaches the signed-in shell', async () => {
      expect(await waitForSignInLanding(live())).toBe('landed');
      diagnostic?.stage('landed');
      await expect(
        live()
          .getByRole('button', { name: /notification/i })
          .first()
      ).toBeVisible();
      diagnostic?.stage('shell-ready');
      expect(providerCalls).toEqual([]);
    });

    test('BP-SESSION-CREATE-001: the sign-in created one BFF session: an opaque Secure HttpOnly __Host- cookie with no Domain, no provider token in the browser or the login answer, and it reads back with the teacher role on a protected screen', async () => {
      const current = live();
      const cookie = (await current.context().cookies()).find((c) => c.name === SESSION_COOKIE);
      expect(cookie, 'the session cookie').toBeDefined();
      expect(cookie?.domain.startsWith('.'), 'a __Host- cookie carries no Domain attribute').toBe(
        false
      );
      await expectBffSessionContract(current, [credentialsOf('teacher').password]);

      const status = await sessionStatus(current);
      expect(status.status).toBe(200);
      expect(
        status.principal && status.tenantBound,
        'the session names the principal and its tenant'
      ).toBe(true);
      expect(status.tokenFields, 'the status answer carries no provider token').toBe(false);
      const roles = await readSessionRoles(current);
      expect(roles.status).toBe(200);
      expect(roles.roles).toContain('teacher');

      await current.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(current, '/teacher/home', /./);
      expect(providerCalls).toEqual([]);
    });

    declarePrincipalBindingJourneys(live);

    test('BP-SESSION-REFRESH-001: an expired-access 401 on a business read makes the portal refresh once through the BFF; the handle rotates, the retried read succeeds, the old handle is refused and the teacher stays signed in', async ({
      browser,
      baseURL,
    }) => {
      const current = live();
      const before = await sessionCookieValue(current.context());
      expect(before).not.toBeNull();

      // Leave the signed-in document before arming the one-shot 401. Otherwise that document can send the read first
      // (it refetches after sign-in), take the injected 401 and start a refresh that the navigation below aborts
      // mid-flight: the server has rotated the handle, the browser never stored it, and the next document is signed
      // out. Staging run-230021 and run-234211 failed that way (gateway log: POST refresh aborted 3 ms after the
      // navigation, then status 401). The journey is about the NEW document's read, so only that one may be refused.
      await current.goto('about:blank');
      let injected = 0;
      await current.route(
        `**${CONFIG_READ}*`,
        async (route) => {
          injected += 1;
          await route.fulfill({
            status: 401,
            contentType: 'application/json',
            body: JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } }),
          });
        },
        { times: 1 }
      );
      const refreshes: number[] = [];
      current.on('response', (r) => {
        if (r.request().method() === 'POST' && pathOf(r) === REFRESH_PATH)
          refreshes.push(r.status());
      });
      const refreshed = current.waitForResponse(
        (r) => r.request().method() === 'POST' && pathOf(r) === REFRESH_PATH,
        {
          timeout: 30_000,
        }
      );
      const retried = current.waitForResponse(
        (r) => pathOf(r) === CONFIG_READ && r.status() === 200,
        { timeout: 30_000 }
      );
      await current.goto('/teacher/home', { waitUntil: 'domcontentloaded' });

      const refresh = await refreshed;
      expect(injected, 'exactly one read was answered 401').toBe(1);
      expect(refresh.status()).toBe(200);
      expect(
        /access_token|refresh_token|provider_token/i.test(await refresh.text()),
        'no provider token in the refresh answer'
      ).toBe(false);
      await retried;
      await expectAuthenticatedView(current, '/teacher/home', /./);
      expect(refreshes, 'one single-flight refresh').toEqual([200]);

      const after = await sessionCookieValue(current.context());
      expect(after, 'the refresh set a session cookie').not.toBeNull();
      expect(after === before, 'the refresh rotated the session handle').toBe(false);
      await expectBffSessionContract(current, [credentialsOf('teacher').password]);
      const status = await sessionStatus(current);
      expect(status.status).toBe(200);
      expect(status.principal && status.tenantBound).toBe(true);
      expect((await readSessionRoles(current)).roles).toContain('teacher');
      expect(providerCalls).toEqual([]);

      // The old handle is dead: a browser that still holds it is not signed in (checked last: FR-013 lets the server
      // revoke the whole chain when a rotated handle is replayed).
      const replay = await browser.newContext({ baseURL });
      try {
        const stale = (await current.context().cookies()).find((c) => c.name === SESSION_COOKIE);
        expect(stale).toBeDefined();
        if (stale && before) await replay.addCookies([{ ...stale, value: before }]);
        const replayPage = await replay.newPage();
        await replayPage.goto('/auth', { waitUntil: 'domcontentloaded' });
        expect((await sessionStatus(replayPage)).status, 'the pre-rotation handle is refused').toBe(
          401
        );
      } finally {
        await replay.close();
      }
    });
  })
);
