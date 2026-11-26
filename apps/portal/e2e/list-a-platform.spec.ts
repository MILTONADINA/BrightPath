import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import type { Locator, Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A platform-operator journeys: tenant
 * provisioning, tenant restriction, SaaS activation and the operational signal
 * read (list A rows 1-3 and 46; first-school-role.catalogue.ts
 * ROLE_CAPABILITIES.platform_operator).
 *
 * Every test drives the real portal screen for its operation as the seeded
 * synthetic operator (auth-principals.ts `operator`: the `platform_admin` label
 * of synthetic-seed.sql plus the live PLATFORM grant seed.sh bootstraps) and
 * asserts the screen's own answer. Nothing here calls the API directly.
 *
 * Portal reachability (presentation only; the backend authorizes every call):
 * the `platform_admin` label owns the /platform-admin tree (roles-admin.ts), and
 * navOperationBindings.ts binds /platform-admin/tenants/provisioning,
 * /platform-admin/tenants/:id/restriction, /platform-admin/tenants/:id/lifecycle
 * and /platform-admin/signals to the four operations. The per-tenant lifecycle
 * URL used to open the feature 14 archive/restore panel (a same-shape route was
 * registered first), which hid the activation screen; it now opens the feature
 * 36 lifecycle screen (tests/routes/platformTenantRoutes.test.tsx).
 *
 * Every request was re-checked against backend/openapi.json on this tree:
 * POST /platform/tenants/provision (DomainPersistenceProvisionTenantDto),
 * GET /platform/tenants/:id, POST /platform/tenants/:tenantId/restrictions
 * (TenancyLifecycleRestrictTenantDto), GET /platform/commercial-offers
 * (limit, cursor), POST /platform/tenants/:tenantId/subscriptions
 * (TenancyLifecycleActivateDto) and GET /ops/signals/:journey all match.
 *
 * Three operations stay NOT_PROVEN, each for a reason on the backend side;
 * their journeys prove only that the screen is reachable and fails closed
 * with the server's exact refusal and no effect:
 *   BP-TENANT-PROVISION-001 the only bound subject verifier is
 *                           UnboundProvisioningSubjectVerifier
 *                           (domain-persistence.module.ts), so every valid
 *                           request answers TENANT.PROVISION.VERIFIER_UNAVAILABLE
 *   BP-TENANT-RESTRICT-001  TENANCY_LIFECYCLE_STEP_UP is bound to
 *                           UnverifiedTenancyLifecycleStepUp
 *                           (tenancy-lifecycle.module.ts), so a granted operator
 *                           is always refused LIFECYCLE.STEP_UP.REQUIRED; no
 *                           portal ceremony can satisfy it
 *   BP-SAAS-ACTIVATE-001    the activation dialog can only choose an approved
 *                           offer from GET /platform/commercial-offers, which
 *                           needs saas.catalog.manage; TENANCY_LIFECYCLE_LIST_A
 *                           (role-grant-module-adapters.ts) maps only
 *                           tenant.restrict, tenant.restrict.lift and
 *                           saas.activate, so the read is refused, no approved
 *                           offer exists in the seed, and the activation POST
 *                           would also meet the unverified step-up above
 *
 * BP-OPS-SIGNAL-001 is proven here for the authorization and the
 * unknown-is-never-healthy rule. Reading an APPROVED inventory's signal state
 * is the journey in list-a-operator.spec.ts, declared only when
 * E2E_OPS_SIGNAL_JOURNEY names an approved inventory (the seed leaves it out:
 * its content is an owner decision, seed/e2e-principals.mjs).
 *
 * The restriction journey uses an effective time in 2099 so that, if the
 * backend ever accepted it, the shared synthetic school is not restricted now.
 */
const RUN = Date.now().toString(36);

/** synthetic-seed.sql step 2: tenant pg_temp.bp_uuid(1, 1), 'Synthetic Demo School'. */
const SEEDED_TENANT = {
  id: '5e1f0001-0000-4000-8000-000000000001',
  name: 'Synthetic Demo School',
} as const;

/** Opens one operator screen as the signed-in operator and asserts the product view. */
async function openOperatorScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** A failure notice carrying the given text (MUI Alert, role alert). */
const alertWith = (scope: Page | Locator, text: string) =>
  scope.getByRole('alert').filter({ hasText: text }).first();

declareListAJourney('platform operator tenant lifecycle and signals', ['operator'], {}, () =>
  test.describe('list A platform journeys', () => {
    test.describe.configure({ mode: 'serial' });

    test('NOT_PROVEN: BP-TENANT-PROVISION-001 (no provider subject verifier is bound, so every request answers TENANT.PROVISION.VERIFIER_UNAVAILABLE); proven: the operator sends a complete provisioning request and the screen shows that refusal with nothing created', async ({
      operatorPage: page,
    }) => {
      await openOperatorScreen(page, '/platform-admin/tenants/provisioning', /provisioning status/i);
      const form = page.getByRole('form', { name: 'New provisioning request' });
      await form.getByLabel('Owner identity proof').fill(`e2e-unverifiable-proof-${RUN}`);
      await form.getByLabel('Country code').fill('KE');
      await form.getByLabel('Institution type').fill('secondary_school');
      await form.getByLabel('School name').fill(`E2E ${RUN} provisioning school`);
      await form.getByLabel('The owner has accepted the legal terms for this school.').check();
      await form.getByRole('button', { name: 'Send request' }).click();

      await expect(
        alertWith(
          page,
          'Provisioning is not available: owner identity verification is not set up yet. Nothing was created.',
        ),
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/^Setup is confirmed\./)).toHaveCount(0);
      await expect(alertWith(page, 'You do not have access to this page.')).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-TENANT-RESTRICT-001 (the lifecycle step-up port is bound to UnverifiedTenancyLifecycleStepUp, so a granted operator is always refused LIFECYCLE.STEP_UP.REQUIRED); proven: the operator is granted past the capability check and the restriction is refused with no restriction recorded', async ({
      operatorPage: page,
    }) => {
      const path = `/platform-admin/tenants/${SEEDED_TENANT.id}/restriction`;
      await openOperatorScreen(page, path, /tenant restriction/i);
      await expect(page.getByRole('heading', { name: SEEDED_TENANT.name })).toBeVisible({ timeout: 15_000 });
      await page.getByRole('button', { name: 'Restrict or suspend' }).click();

      const dialog = page.getByRole('dialog', { name: `Restrict ${SEEDED_TENANT.name}` });
      await expect(dialog).toBeVisible();
      await dialog.getByLabel('Effective time (your local time)').fill('2099-01-01T00:00');
      await dialog.getByLabel('Reason').fill(`E2E ${RUN} restriction`);
      await dialog.getByLabel('Confirmation').fill(SEEDED_TENANT.name);
      await dialog.getByRole('button', { name: 'Restrict', exact: true }).click();

      // The grant is read first: a missing grant would answer the neutral denial instead.
      await expect(
        alertWith(dialog, 'Confirm your password and a fresh authenticator code, then try again.'),
      ).toBeVisible({ timeout: 15_000 });
      await expect(alertWith(dialog, 'This action is not available for your account.')).toHaveCount(0);
      await expect(page.getByText(/^Restricted from /)).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-SAAS-ACTIVATE-001 (the offer catalogue read needs saas.catalog.manage, which no list A row grants, and no approved offer is seeded, so no terms can be chosen); proven: the operator reaches the tenant lifecycle screen, opens activation and cannot activate anything', async ({
      operatorPage: page,
    }) => {
      const path = `/platform-admin/tenants/${SEEDED_TENANT.id}/lifecycle`;
      await openOperatorScreen(page, path, new RegExp(`^Tenant lifecycle: ${SEEDED_TENANT.name}$`));
      await page.getByRole('button', { name: 'Activate terms' }).click();

      const dialog = page.getByRole('dialog', { name: `Activate terms for ${SEEDED_TENANT.name}` });
      await expect(dialog).toBeVisible();
      await expect(alertWith(dialog, 'This action is not available for your account.')).toBeVisible({
        timeout: 15_000,
      });
      await expect(dialog.getByLabel('Approved offer')).toHaveCount(0);
      await expect(dialog.getByRole('button', { name: 'Activate terms' })).toBeDisabled();
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByText('Terms are active.')).toHaveCount(0);
    });

    test('BP-OPS-SIGNAL-001: the operator is admitted to the signal read, and a journey with no approved inventory answers Not found, never healthy', async ({
      operatorPage: page,
    }) => {
      const journey = `e2e-unapproved-${RUN}`;
      await openOperatorScreen(page, '/platform-admin/signals', /operational signals/i);
      await page.getByLabel('Journey id').fill(journey);
      await page.getByRole('button', { name: 'Show signals' }).click();

      const notFound = alertWith(page, 'No approved record exists for this request.');
      await expect(notFound).toBeVisible({ timeout: 15_000 });
      await expect(notFound).toContainText('Not found');
      // Admitted: PROFILE.CAPABILITY.NOT_GRANTED would render "Access denied" instead.
      await expect(alertWith(page, 'Access denied')).toHaveCount(0);
      await expect(page.getByRole('table', { name: `Signals for journey ${journey}` })).toHaveCount(0);
      await expect(page.getByText(/signals observed within their threshold/)).toHaveCount(0);
    });
  }),
);
