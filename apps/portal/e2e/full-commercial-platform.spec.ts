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
    await publicExpect.poll(() => new URL(page.url()).pathname).toBe('/accept-invitation');
  });
});

declareListAJourney(
  'P7 subscriptions and billing (school administrator)',
  ['seededAdmin'],
  {},
  () =>
    test.describe('P7 subscriptions and billing', () => {
      test('feature 93 alias: /settings/billing forwards to subscription billing and keeps its query', async ({ seededAdminPage: page }) => {
        await page.goto('/settings/billing?upgrade=true', { waitUntil: 'domcontentloaded' });
        await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).not.toBe('/settings/billing');
        expect(new URL(page.url()).search).toContain('upgrade=true');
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
      // PORTAL FINDING (not fixed here, product code): apps/portal/src/pages/alumni/AlumniManager.tsx:47-55 renders the
      // generic ErrorState "Failed to load" / "Please try again or contact support." for the server's capability
      // refusal instead of a clear denied state, and offers a retry that can never succeed. The refusal code itself is
      // unregistered (backend alumni-event-capability.guard.ts:94 ALUMNI.EVENT.CAPABILITY_REQUIRED is logged as
      // registry_unknown_code by the error envelope). This journey pins what the user sees today.
      test('NOT_PROVEN: BP-BLUEPRINT-0700-001 staff reaching the alumni manager and the alumni dashboard (feature 46 OWNER-EVENT-001: alumni events and the event feed stay disabled in V1; feature 50: alumni is entirely outside the first-school profile; feature 44/45: a role label creates no alumni authority). Proven here only: the administrator stays on /alumni but the alumni manager never renders and the page shows "Failed to load", and the server refuses the alumni events read both screens use with 403 ALUMNI.EVENT.CAPABILITY_REQUIRED', async ({ seededAdminPage: page }) => {
        await page.goto('/alumni', { waitUntil: 'domcontentloaded' });
        await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe('/alumni');
        await expect(page.getByText('Failed to load', { exact: true })).toBeVisible({ timeout: 20_000 });
        await expect(page.getByRole('heading', { name: /alumni manager/i })).toHaveCount(0);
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
