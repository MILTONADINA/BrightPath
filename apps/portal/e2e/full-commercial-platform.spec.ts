import { test as publicTest, expect as publicExpect } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { bffRead, expectRouteDenied, INVENTED_PLAN, SIGN_UP_PATHS } from './full-commercial-platform.helpers';
import { expectRefused } from './not-proven-refusal';

/**
 * P7 #48 browser journeys for the commercial platform: self-serve sign-up, subscriptions and billing, platform
 * admin and alumni. Authoritative requirements: features/feature-05 (OWNER-IDENTITY-001, self-service sign-up off
 * in release 1), feature-36 (FR-007..FR-012 commercial offers, no invented plan), feature-93 (FR-009/FR-010
 * standing, US-93.x console) and features 44-50 (alumni purposes, consent, contribution).
 *
 * Money safety: no journey here enters a card or touches a payment provider. A provider is exercised only in its
 * own test or sandbox mode by a journey that names it, and none is named in release 1, so every payment-shaped
 * check below asserts ABSENCE (no card entry, no invented plan).
 *
 * Seed needs (no new seed): the public journeys need only a running portal. The rest run through
 * declareListAJourney (E2E_LIST_A_JOURNEYS=true, loopback APP_URL) with the synthetic `seededAdmin` and `operator`
 * principals deploy/selfhost/seed already writes; they need no fixtures-file ids.
 *
 * Principal: the school administrator is `seededAdminPage`, seed.sh's role-holding administrator (SYNTH_ADMIN_*
 * read from the gitignored local accounts file by auth.fixture.ts; auth-principals.ts `seededAdmin`). It is never
 * E2E_ADMIN_*: the runner exports those as the invited step-up administrator, which holds a role GRANT but no
 * user_roles row, so the portal's role-label route allowlist refuses it before the screen a journey proves, and a
 * denial observed with it would prove nothing about the feature boundary.
 * The platform-operator journeys use `operatorPage` (SYNTH_OPERATOR_*, local accounts file only).
 */

publicTest.describe('P7 self-serve sign-up (release 1: off)', () => {
  publicTest(
    'NOT_PROVEN: OWNER-IDENTITY-001 self-service sign-up enablement is undecided; every sign-up URL is denied to /auth',
    async ({ page }) => {
      for (const path of SIGN_UP_PATHS) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await publicExpect
          .poll(() => new URL(page.url()).pathname, { message: `${path} must not serve a sign-up screen` })
          .toBe('/auth');
        await publicExpect(page.getByText('Welcome back')).toBeVisible({ timeout: 15_000 });
        // Deny by default: no school-creation field and no sign-up or trial control is offered.
        await publicExpect(page.getByRole('button', { name: /sign up|create (an )?account|start .*trial|get started/i })).toHaveCount(0);
        await publicExpect(page.getByLabel(/school name/i)).toHaveCount(0);
      }
    },
  );

  publicTest('feature 05 release-1 decision (OWNER-IDENTITY-001): the only account-creation path the sign-in page offers is invitation activation', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    const invitation = page.getByRole('button', { name: /have an invitation/i });
    await publicExpect(invitation).toBeVisible({ timeout: 15_000 });
    await invitation.click();
    // The button opens /accept-invitation, which forwards to the identity acceptance page
    // (AcceptInvitation.tsx IDENTITY_ACCEPT_PATH; feature 21 US-21.3, FR-019, FR-026). The journey
    // asserts where the person lands, and that it is the invitation activation page.
    await publicExpect.poll(() => new URL(page.url()).pathname).toBe('/identity/accept');
  });
});

/** Where the feature 93 alias forwards (admin.routes.tsx RedirectPreservingQuery). */
const BILLING_DESTINATION = '/finance/subscription-billing';

declareListAJourney(
  'P7 subscriptions and billing (school administrator)',
  ['seededAdmin'],
  {},
  () =>
    test.describe('P7 subscriptions and billing', () => {
      test('feature 93 alias: /settings/billing forwards to subscription billing and keeps its query', async ({ seededAdminPage: page }) => {
        // The destination consumes the query: SubscriptionBillingPage opens the upgrade flow on `upgrade=true` and then
        // strips it (setSearchParams replace). Reading page.url() once raced that strip (third staging run). Every URL
        // the frame commits is recorded from before the navigation, so the forwarded URL is observed whatever the
        // timing, and the final URL is read only once the destination is reached.
        const committed: URL[] = [];
        const record = (frame: import('@playwright/test').Frame) => {
          if (frame === page.mainFrame()) committed.push(new URL(frame.url()));
        };
        page.on('framenavigated', record);
        try {
          await page.goto('/settings/billing?upgrade=true', { waitUntil: 'domcontentloaded' });
          await page.waitForURL((url) => url.pathname === BILLING_DESTINATION, { timeout: 15_000 });
          await expect
            .poll(() => committed.some((url) => url.pathname === BILLING_DESTINATION && url.searchParams.get('upgrade') === 'true'), {
              message: `the alias must forward to ${BILLING_DESTINATION} with upgrade=true`,
              timeout: 15_000,
            })
            .toBe(true);
        } finally {
          page.off('framenavigated', record);
        }
      });

      test('NOT_PROVEN: OWNER-FINANCE-001 which principal sees the tenant billing standing is undecided; no free plan is ever invented', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/settings/billing/standing', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main, [role="main"], h1').first()).toBeVisible({ timeout: 15_000 });
        // Whichever screen answers (the standing page or the access-denied one), it invents no plan (feature 36 FR-009).
        expect(await page.locator('body').innerText()).not.toMatch(INVENTED_PLAN);
        // The server read refuses or answers; it never fails with a server error and never carries an invented plan.
        const standing = await bffRead(page, '/subscription/standing');
        expect(standing.status, 'the standing read is answered, not a server error').toBeLessThan(500);
        expect(standing.text).not.toMatch(INVENTED_PLAN);
      });

      test('feature 36 FR-009: a school administrator is refused the operator commercial offers read', async ({ seededAdminPage: page }) => {
        await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
        const offers = await bffRead(page, '/platform/commercial-offers');
        expect(offers.status, 'commercial offers are an operator-only read').toBe(403);
      });
    }),
);

declareListAJourney(
  'P7 platform admin (tenant administrator boundary)',
  ['seededAdmin'],
  {},
  () =>
    test.describe('P7 platform admin boundary', () => {
      test('feature 93 / ADR-006: a school administrator is turned away from every operator screen', async ({ seededAdminPage: page }) => {
        await expectRouteDenied(page, '/platform-admin/tenants', /^tenants$/i);
        await expectRouteDenied(page, '/platform-admin/subscriptions', /subscriptions & entitlements/i);
        await expectRouteDenied(page, '/platform/saas-lifecycle/subscriptions', /subscription lifecycle/i);
      });
    }),
);

declareListAJourney(
  'P7 platform admin (operator)',
  ['operator'],
  {},
  () =>
    test.describe('P7 platform admin operator screens', () => {
      // Both operator journeys only read (no elevation, no sign-out), so they share one operator sign-in.
      test.use({ readOnlyJourneys: true });

      test('platform operator reaches the tenant list, the entitlements console and the SaaS lifecycle console', async ({
        operatorPage: page,
      }) => {
        await page.goto('/platform-admin/tenants', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/platform-admin/tenants', /^tenants$/i);

        await page.goto('/platform-admin/subscriptions', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/platform-admin/subscriptions', /subscriptions & entitlements/i);

        await page.goto('/platform/saas-lifecycle/subscriptions', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/platform/saas-lifecycle/subscriptions', /subscription lifecycle/i);
      });

      test('NOT_PROVEN: BP-SAAS-CATALOG-001 the operator reading the commercial offers (feature 36 Release Status: BP-SAAS-CATALOG-001 is List C, disabled, post-launch; saas.catalog.manage has no grant source in release 1, OWNER-GRANT-001). Proven here only: the operator reaches the commercial offers console, which shows a refusal and never an offer list or an invented free plan, and the server refuses GET /platform/commercial-offers with 403', async ({
        operatorPage: page,
      }) => {
        await page.goto('/platform-admin/commercial-offers', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/platform-admin/commercial-offers', /commercial offers/i);
        // The page's refusal state (CommercialOffersPage: the offers read failed) instead of any list or empty list.
        await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText('No offers have been drafted yet.')).toHaveCount(0);
        await expect(page.getByRole('table', { name: 'Commercial offers' })).toHaveCount(0);
        expect(await page.locator('main, body').first().innerText()).not.toMatch(INVENTED_PLAN);
        const offers = await bffRead(page, '/platform/commercial-offers');
        expect(offers.status, 'saas.catalog.manage is granted to no operator in release 1').toBe(403);
        expect(offers.text).not.toMatch(INVENTED_PLAN);
      });
    }),
);

declareListAJourney(
  'P7 alumni (school administrator)',
  ['seededAdmin'],
  {},
  () =>
    test.describe('P7 alumni', () => {
      // Since dev 115999edb9 (Batch 7) every mounted alumni screen is ABSENT from a release build
      // (release-profile-routes.ts, quoting feature 50 Assumptions: "/admin/alumni and /support/alumni are portal routes
      // ... that must be absent or denied in the V1 build"), so /alumni renders the not-found page. The fourth staging
      // run observed it (run-111655: heading "404", "Page not found"); before that the screen mounted and showed a
      // generic "Failed to load" for the server's capability refusal.
      test('NOT_PROVEN: BP-BLUEPRINT-0700-001 staff reaching the alumni manager and the alumni dashboard (feature 46 OWNER-EVENT-001: alumni events and the event feed stay disabled in V1; feature 50: alumni is entirely outside the first-school profile; feature 44/45: a role label creates no alumni authority). Proven here only: /alumni and /alumni/dashboard are absent from the release build (the not-found page, never the alumni manager), and the server refuses the alumni events read both screens use with 403 ALUMNI.EVENT.CAPABILITY_REQUIRED', async ({ seededAdminPage: page }) => {
        // release-profile-routes.ts: a release (or unknown) build drops the ABSENT routes; an explicit development or
        // test build keeps them so they stay verifiable against the backend (src/tests/routes/alumni-release-absent.test.tsx).
        // The staging run builds with PORTAL_BUILD_MODE=test, so the journey follows the build it was given.
        const releaseBuild = !['development', 'test'].includes(process.env.PORTAL_BUILD_MODE || '');
        for (const route of ['/alumni', '/alumni/dashboard']) {
          await page.goto(route, { waitUntil: 'domcontentloaded' });
          if (releaseBuild) {
            await expect(page.getByText('Page not found', { exact: true })).toBeVisible({ timeout: 20_000 });
            await expect(page.getByRole('heading', { name: /alumni manager|alumni dashboard/i })).toHaveCount(0);
          } else {
            await expect(page.locator('main, [role="main"], h1').first()).toBeVisible({ timeout: 20_000 });
            await expect(page.getByText('Page not found', { exact: true })).toHaveCount(0, { timeout: 20_000 });
          }
        }
        await expectRefused(page, '/alumni/events', 403, 'ALUMNI.EVENT.CAPABILITY_REQUIRED');
      });

      test('NOT_PROVEN: BP-BLUEPRINT-0685-001 which grants admit the alumni directory is undecided; no contact is published by default', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/alumni/directory', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main, [role="main"], h1').first()).toBeVisible({ timeout: 15_000 });
        // feature 50 FR-002/FR-003: no Boolean default stands for consent, so no contact link is rendered unprompted.
        await expect(page.locator('a[href^="mailto:"], a[href^="tel:"]')).toHaveCount(0);
      });

      test('NOT_PROVEN: BP-BLUEPRINT-0710-FUND-ALLOCATE-001 the alumni contribution provider is undecided; no card entry is offered', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/alumni/donations', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main, [role="main"], h1').first()).toBeVisible({ timeout: 15_000 });
        await expect(page.locator('input[autocomplete="cc-number"], iframe[src*="stripe" i], iframe[src*="paystack" i]')).toHaveCount(0);
      });
    }),
);
