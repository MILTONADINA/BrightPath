import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import { completeStepUp, stepUpDialog, STEP_UP_JOURNEY_TIMEOUT_MS } from './list-a-step-up';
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
 * BP-TENANT-RESTRICT-001 is proven end to end: TENANCY_LIFECYCLE_STEP_UP is
 * bound to SessionElevationTenancyLifecycleStepUp (tenancy-lifecycle.module.ts),
 * so the restriction dialog asks for the PLATFORM_TENANT_LIFECYCLE purpose
 * (StepUpDialog "Create, change or retire a school account"), the journey
 * answers it with the operator's password and a fresh TOTP code
 * (list-a-step-up.ts, first refusing a wrong code), and the server records the
 * transition. The operator holds no `tenant.lifecycle.read` (TENANCY_LIFECYCLE_LIST_A
 * maps only tenant.restrict, tenant.restrict.lift and saas.activate), so the
 * timeline is not readable; the read-back after reload is the server's own
 * answer on the same screen: a second restriction is refused because one is in
 * force, and a second lift of the same restriction answers its recorded state.
 * The restriction id comes from observing the screen's own POST response.
 *
 * Two operations stay NOT_PROVEN, each for a reason on the backend side;
 * their journeys prove only that the screen is reachable and fails closed
 * with the server's exact refusal and no effect:
 *   BP-TENANT-PROVISION-001 the only bound subject verifier is
 *                           UnboundProvisioningSubjectVerifier
 *                           (domain-persistence.module.ts), so every valid
 *                           request answers TENANT.PROVISION.VERIFIER_UNAVAILABLE
 *   BP-SAAS-ACTIVATE-001    the activation dialog can only choose an approved
 *                           offer from GET /platform/commercial-offers, which
 *                           needs saas.catalog.manage; TENANCY_LIFECYCLE_LIST_A
 *                           (role-grant-module-adapters.ts) maps only
 *                           tenant.restrict, tenant.restrict.lift and
 *                           saas.activate, so the read is refused and no approved
 *                           offer exists in the seed
 *
 * BP-OPS-SIGNAL-001 is proven here for the authorization and the
 * unknown-is-never-healthy rule. Reading an APPROVED inventory's signal state
 * is the journey in list-a-operator.spec.ts, declared only when
 * E2E_OPS_SIGNAL_JOURNEY names an approved inventory (the seed leaves it out:
 * its content is an owner decision, seed/e2e-principals.mjs).
 *
 * The restriction window is 2099-01-01 to 2099-06-01 so the shared synthetic
 * school, which other journeys use concurrently, is never restricted now; the
 * lift is after the start, so it is a real lift (state lifted), not the
 * cancellation of a scheduled restriction. A run that dies between the two
 * journeys leaves that 2099 restriction in force, and the next run's restrict
 * is then refused as a conflict.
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

/** StepUpDialog's label for PLATFORM_TENANT_LIFECYCLE (components/web-session/StepUpDialog.tsx). */
const LIFECYCLE_PURPOSE = 'Create, change or retire a school account';
const RESTRICT_FROM = '2099-01-01T00:00';
const LIFT_FROM = '2099-06-01T00:00';
const RESTRICTION_PATH = `/platform-admin/tenants/${SEEDED_TENANT.id}/restriction`;
/** Server-rendered result notices of PlatformTenantRestrictionPage (role status). */
const RESTRICTED_NOTICE = /^Restricted from .*Your data is kept\. You can still export it and contact support\.$/;
const LIFTED_NOTICE = /^Restriction lifted from .+\.$/;
const CONFLICT_COPY = 'The restriction changed since you opened it. Reload to see the recorded state.';

let restrictionId = '';

/** Fills the open restrict/lift dialog with an explicit time, a reason and the exact school name, and submits. */
async function submitRestrictionDialog(page: Page, mode: 'restrict' | 'lift', effective: string, reason: string) {
  const dialog = page.getByRole('dialog', {
    name: mode === 'restrict' ? `Restrict ${SEEDED_TENANT.name}` : `Lift the restriction on ${SEEDED_TENANT.name}`,
  });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Effective time (your local time)').fill(effective);
  await dialog.getByLabel('Reason').fill(reason);
  await dialog.getByLabel('Confirmation').fill(SEEDED_TENANT.name);
  await dialog.getByRole('button', { name: mode === 'restrict' ? 'Restrict' : 'Lift restriction', exact: true }).click();
  return dialog;
}

/**
 * The server asks for the purpose again only when this session holds no live elevation for it (a grant lasts
 * 15 minutes and is not consumed; a rotated session drops it). This answers the dialog when it opens and otherwise
 * waits for the screen's answer; the backend decides either way.
 */
async function stepUpIfAsked(page: Page, answered: Locator): Promise<void> {
  await expect(stepUpDialog(page).or(answered).first()).toBeVisible({ timeout: 15_000 });
  if (await stepUpDialog(page).isVisible()) await completeStepUp(page, 'operator', LIFECYCLE_PURPOSE);
}

const restrictionPost = (page: Page) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname.endsWith(`/platform/tenants/${SEEDED_TENANT.id}/restrictions`) &&
      r.ok(),
    { timeout: 60_000 },
  );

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

    test('BP-TENANT-RESTRICT-001: the platform operator restricts the synthetic school after the step-up ceremony, and the restriction reads back', async ({
      operatorPage: page,
    }) => {
      test.setTimeout(STEP_UP_JOURNEY_TIMEOUT_MS);
      await openOperatorScreen(page, RESTRICTION_PATH, /tenant restriction/i);
      await expect(page.getByRole('heading', { name: SEEDED_TENANT.name })).toBeVisible({ timeout: 15_000 });
      await page.getByRole('button', { name: 'Restrict or suspend' }).click();

      const recorded = restrictionPost(page);
      const dialog = await submitRestrictionDialog(page, 'restrict', RESTRICT_FROM, `E2E ${RUN} restriction`);
      // No earlier journey in this worker asked for PLATFORM_TENANT_LIFECYCLE, so the server must ask now.
      await completeStepUp(page, 'operator', LIFECYCLE_PURPOSE, { refuseFirst: true });
      const response = await recorded;
      // The API answers { success, data } (ResponseInterceptor); the recorded row is `data`.
      const envelope = (await response.json()) as {
        data?: { id?: string; state?: string; reason?: string } | null;
      };
      const body = envelope.data ?? {};
      expect(body.state, 'the server recorded the restriction in force').toBe('in_force');
      expect(body.reason, 'the reason is recorded with the transition').toBe(`E2E ${RUN} restriction`);
      restrictionId = body.id ?? '';
      expect(restrictionId, 'the server returned the restriction id').toMatch(/^[0-9a-f-]{36}$/);

      await expect(dialog).toBeHidden({ timeout: 15_000 });
      await expect(page.getByRole('status').filter({ hasText: RESTRICTED_NOTICE })).toBeVisible();
      await expect(page.getByText('A restriction is selected for lifting')).toBeVisible();
      await expect(alertWith(page, 'This action is not available for your account.')).toHaveCount(0);

      // Read back after reload: the page keeps nothing, so only the server knows a restriction is in force.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, RESTRICTION_PATH, /tenant restriction/i);
      await expect(page.getByRole('status').filter({ hasText: RESTRICTED_NOTICE })).toHaveCount(0);
      await page.getByRole('button', { name: 'Restrict or suspend' }).click();
      const again = await submitRestrictionDialog(page, 'restrict', RESTRICT_FROM, `E2E ${RUN} second restriction`);
      const conflict = alertWith(again, CONFLICT_COPY);
      await stepUpIfAsked(page, conflict);
      await expect(conflict).toBeVisible({ timeout: 15_000 });
      await again.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByRole('status').filter({ hasText: RESTRICTED_NOTICE })).toHaveCount(0);
    });

    test('BP-TENANT-RESTRICT-001: the operator lifts that restriction under the step-up ceremony (answered afresh whenever the server asks again), and the lift reads back after reload', async ({
      operatorPage: page,
    }) => {
      test.setTimeout(STEP_UP_JOURNEY_TIMEOUT_MS);
      expect(restrictionId, 'the restriction journey ran first').not.toBe('');
      const path = `${RESTRICTION_PATH}?restriction=${restrictionId}`;
      await openOperatorScreen(page, path, /tenant restriction/i);
      await expect(page.getByText('A restriction is selected for lifting')).toBeVisible({ timeout: 15_000 });

      const lifted = page.getByRole('status').filter({ hasText: LIFTED_NOTICE });
      await page.getByRole('button', { name: 'Lift restriction' }).click();
      const dialog = await submitRestrictionDialog(page, 'lift', LIFT_FROM, `E2E ${RUN} lift`);
      await stepUpIfAsked(page, lifted);
      await expect(dialog).toBeHidden({ timeout: 15_000 });
      await expect(lifted).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('The scheduled restriction was cancelled before it started.')).toHaveCount(0);

      // Read back after reload: a second lift of the same restriction records nothing and answers its recorded state.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, path, /tenant restriction/i);
      await expect(lifted).toHaveCount(0);
      await page.getByRole('button', { name: 'Lift restriction' }).click();
      const again = await submitRestrictionDialog(page, 'lift', LIFT_FROM, `E2E ${RUN} second lift`);
      await stepUpIfAsked(page, lifted);
      await expect(again).toBeHidden({ timeout: 15_000 });
      await expect(lifted).toBeVisible({ timeout: 15_000 });
      await expect(alertWith(page, CONFLICT_COPY)).toHaveCount(0);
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
