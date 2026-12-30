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
 * POST /platform/tenants/provision (DomainPersistenceProvisionTenantDto with
 * owner_contact_email),
 * GET /platform/tenants/:id, POST /platform/tenants/:tenantId/restrictions
 * (TenancyLifecycleRestrictTenantDto), POST /platform/tenants/:tenantId/subscriptions
 * (TenancyLifecycleActivateDto) and GET /ops/signals/:journey all match.
 * GET /platform/tenants/:tenantId/activation-offers (limit) is new on this
 * branch (tenant-subscription-terms.controller.ts) and enters openapi.json
 * at the next regeneration.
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
 * BP-TENANT-PROVISION-001 follows the CTO decision of 2026-11-28 under
 * OWNER-INVITE-001: provisioning commits the tenant with ONE pending
 * bootstrap-owner invitation and no principal; the journey asserts the
 * server's answer (COMMITTED, owner INVITED_NOT_ACCEPTED, no invitation
 * secret) and the screen's owner notice. It stays NOT_PROVEN in the inventory
 * until a staging run passes it (docs/evidence/lista-row01-tenant-provision-20261128.md).
 *
 * BP-SAAS-ACTIVATE-001 is driven end to end: the activation dialog reads its
 * choices from GET /platform/tenants/:tenantId/activation-offers, the
 * activation duty's own supporting read (INV-AUTHZ-046, admitted by
 * saas.activate, which TENANCY_LIFECYCLE_LIST_A maps), not the operator
 * catalogue (saas.catalog.manage, list C); synthetic-seed.sql seeds one
 * approved no-charge offer for the synthetic tenant; the operator activates it
 * under the PLATFORM_TENANT_LIFECYCLE step-up and the server answers active.
 * OWNER_DECISIONS_2026-10-07.md:2541: activation creates or sets the
 * tenant_subscription row SubscriptionGuard reads, with the offer's explicit
 * entitlement term (entitlement_ends_at; an offer without one is refused), so
 * the activation answer carries that subscription and a subscription-guarded
 * read by a member of the tenant (the synthetic grade approver, its own
 * browser context, GET /students on the learner list) answers 200. The seed
 * also pre-seeds an active zero-cost subscription for the other journeys, so
 * the discriminating check is current_period_end equal to the chosen offer's
 * entitlement_ends_at, which the seeded row does not carry.
 * The read-back is the server's refusal of a second activation
 * (SAAS.TERMS.ALREADY_ACTIVE). It needs a freshly seeded stack, as the MFA
 * journeys already do: an earlier run's active terms make the first
 * activation answer that refusal.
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

const LIFECYCLE_PATH = `/platform-admin/tenants/${SEEDED_TENANT.id}/lifecycle`;
/**
 * synthetic-seed.sql (list A row 3): the one approved no-charge offer addressed to the synthetic tenant,
 * pg_temp.bp_uuid(46, 1). The dialog's confirmation literal is `<offer_key> v<version>`.
 */
const SEEDED_OFFER = {
  id: '5e1f002e-0000-4000-8000-000000000001',
  literal: 'synthetic-staging-no-charge v1',
} as const;
/** platform-lifecycle-shared.ts copy for SAAS.TERMS.ALREADY_ACTIVE. */
const ALREADY_ACTIVE_COPY =
  'This tenant already has active or pending terms. Review the lifecycle timeline before changing them.';

const activationOffersRead = (page: Page) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === 'GET' &&
      new URL(r.url()).pathname.endsWith(`/platform/tenants/${SEEDED_TENANT.id}/activation-offers`) &&
      r.ok(),
    { timeout: 60_000 },
  );

/** A subscription-guarded tenant read: the learner list's GET /students (SubscriptionGuard is global). */
const guardedStudentsRead = (page: Page) =>
  page.waitForResponse(
    (r) => r.request().method() === 'GET' && new URL(r.url()).pathname.endsWith('/api/v1/students'),
    { timeout: 60_000 },
  );

const activationPost = (page: Page) =>
  page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname.endsWith(`/platform/tenants/${SEEDED_TENANT.id}/subscriptions`) &&
      r.ok(),
    { timeout: 60_000 },
  );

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

declareListAJourney('platform operator tenant lifecycle and signals', ['operator', 'gradeApprover'], {}, () =>
  test.describe('list A platform journeys', () => {
    test.describe.configure({ mode: 'serial' });

    test('BP-TENANT-PROVISION-001: the operator provisions a new school, the server answers it committed with its bootstrap owner invited and not yet accepted, and a status check returns the same tenant', async ({
      operatorPage: page,
    }) => {
      test.setTimeout(STEP_UP_JOURNEY_TIMEOUT_MS);
      await openOperatorScreen(page, '/platform-admin/tenants/provisioning', /provisioning status/i);
      const form = page.getByRole('form', { name: 'New provisioning request' });
      // A fresh owner address per run: one live provisioning per owner contact.
      await form.getByLabel('Owner work email').fill(`e2e-owner-${RUN}@brightpath-e2e.example`);
      await form.getByLabel('Country code').fill('KE');
      await form.getByLabel('Institution type').fill('secondary_school');
      await form.getByLabel('School name').fill(`E2E ${RUN} provisioning school`);
      await form.getByLabel('The owner has accepted the legal terms for this school.').check();
      const provisionAnswer = () =>
        page.waitForResponse(
          (r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/platform/tenants/provision'),
          { timeout: 60_000 }
        );
      const first = provisionAnswer();
      await form.getByRole('button', { name: 'Send request' }).click();

      // ADR-007 Amendment 4 point 7: the server refuses provisioning until a step-up bound to this exact request
      // exists, so the first answer is the registered refusal and nothing was applied.
      const refusedFirst = await first;
      expect(refusedFirst.status()).toBe(403);
      expect(((await refusedFirst.json()) as { error?: { code?: string } }).error?.code).toBe('AUTH.ELEVATION.REQUIRED');
      const answered = provisionAnswer();
      await completeStepUp(page, 'operator', LIFECYCLE_PURPOSE);

      // The server's own answer to the one retry: a committed tenant with a pending owner invitation, no principal, no secret.
      const response = await answered;
      expect(response.status()).toBe(201);
      // Playwright reads the wire envelope; backendApi unwraps it only for the portal.
      const envelope = (await response.json()) as { success: boolean; data: Record<string, unknown> };
      expect(envelope.success).toBe(true);
      const body = envelope.data;
      expect(body).toMatchObject({ state: 'COMMITTED', owner_state: 'INVITED_NOT_ACCEPTED' });
      expect(body.tenant_id).toEqual(expect.stringMatching(/^[0-9a-f-]{36}$/));
      expect(Object.keys(body).sort()).toEqual(
        ['organization_ids', 'owner_invitation_expires_at', 'owner_state', 'recovery_hint', 'state', 'tenant_id'].sort()
      );
      const tenantId = body.tenant_id as string;

      await expect(page.getByText(/^Setup is confirmed\./)).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/^Owner invited, not yet accepted\./)).toBeVisible();
      await expect(page.getByText(`Tenant: ${tenantId}`)).toBeVisible();

      // Read-back: the status read answers the same tenant and the same owner state.
      await page.getByRole('button', { name: 'Check status' }).click();
      await expect(page.getByText(`Tenant: ${tenantId}`)).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/^Owner invited, not yet accepted\./)).toBeVisible();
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
      // The provisioning step-up above was bound to that one request and consumed with it, so the server must ask now.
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

    test('BP-SAAS-ACTIVATE-001: the platform operator chooses the approved no-charge terms from the activation read, activates them under the step-up ceremony, the server records them active with the tenant subscription until the offer entitlement end, and a subscription-guarded read of that tenant succeeds', async ({
      operatorPage: page,
      gradeApproverPage: member,
    }) => {
      test.setTimeout(STEP_UP_JOURNEY_TIMEOUT_MS);
      const choices = activationOffersRead(page);
      await openOperatorScreen(page, LIFECYCLE_PATH, new RegExp(`^Tenant lifecycle: ${SEEDED_TENANT.name}$`));
      await page.getByRole('button', { name: 'Activate terms' }).click();
      const dialog = page.getByRole('dialog', { name: `Activate terms for ${SEEDED_TENANT.name}` });
      await expect(dialog).toBeVisible();

      // The choices are the server's answer to the activation's own supporting read (saas.activate), not the
      // catalogue (saas.catalog.manage): exactly the seeded approved offer addressed to this tenant.
      const read = (await (await choices).json()) as {
        data?: {
          items?: Array<{ id?: string; offer_key?: string; version?: number; eligible_tenant_id?: string; entitlement_ends_at?: string }>;
          truncated?: boolean;
        };
      };
      const items = read.data?.items ?? [];
      const chosen = items.find((o) => o.id === SEEDED_OFFER.id);
      expect(chosen?.entitlement_ends_at, 'the choice carries its explicit entitlement term').toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(items.map((o) => o.id), 'the activation read lists the seeded approved offer').toContain(SEEDED_OFFER.id);
      expect(items.every((o) => o.eligible_tenant_id === SEEDED_TENANT.id), 'only offers addressed to this tenant').toBe(true);
      expect(read.data?.truncated).toBe(false);
      await expect(alertWith(dialog, 'This action is not available for your account.')).toHaveCount(0);

      await dialog.getByLabel('Approved offer').click();
      await page.getByRole('option', { name: new RegExp(`^${SEEDED_OFFER.literal} `) }).click();
      await expect(dialog.getByLabel(/Collection evidence reference/)).not.toHaveAttribute('required');
      await dialog.getByLabel('Confirmation').fill(SEEDED_OFFER.literal);

      const recorded = activationPost(page);
      const activated = page.getByRole('status').filter({ hasText: 'Terms are active.' });
      await dialog.getByRole('button', { name: 'Activate terms' }).click();
      await stepUpIfAsked(page, activated);
      const response = await recorded;
      const envelope = (await response.json()) as {
        data?: {
          id?: string;
          state?: string;
          offer_id?: string;
          offer_version?: number;
          subscription?: { id?: string; status?: string; current_period_end?: string } | null;
        } | null;
      };
      const terms = envelope.data ?? {};
      expect(terms.state, 'the server recorded the terms active').toBe('active');
      expect(terms.offer_id, 'the terms are the chosen approved offer').toBe(SEEDED_OFFER.id);
      expect(terms.offer_version).toBe(1);
      expect(terms.id, 'the server returned the terms id').toMatch(/^[0-9a-f-]{36}$/);
      // OWNER_DECISIONS_2026-10-07.md:2541: the activation created or set the row SubscriptionGuard reads.
      expect(terms.subscription?.status, 'the tenant subscription is active').toBe('active');
      expect(terms.subscription?.id, 'the server returned the subscription id').toMatch(/^[0-9a-f-]{36}$/);
      expect(
        new Date(terms.subscription?.current_period_end ?? '').toISOString(),
        'the subscription runs until the chosen offer entitlement end',
      ).toBe(new Date(chosen?.entitlement_ends_at ?? '').toISOString());
      await expect(dialog).toBeHidden({ timeout: 15_000 });
      await expect(activated).toBeVisible({ timeout: 15_000 });

      // A subscription-guarded read by a member of the same tenant now succeeds (never 402 SUBSCRIPTION.INACTIVE).
      const guarded = guardedStudentsRead(member);
      await skipToursLikeAUser(member);
      await member.goto('/students', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(member, '/students', /student management/i);
      const guardedAnswer = await guarded;
      expect(guardedAnswer.status(), 'the subscription-guarded tenant read is admitted').toBe(200);

      // Read back after reload (the operator holds no tenant.lifecycle.read, so the timeline is not readable):
      // a second activation with a new intent is refused by the server because these terms are now active.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LIFECYCLE_PATH, new RegExp(`^Tenant lifecycle: ${SEEDED_TENANT.name}$`));
      await expect(activated).toHaveCount(0);
      await page.getByRole('button', { name: 'Activate terms' }).click();
      const again = page.getByRole('dialog', { name: `Activate terms for ${SEEDED_TENANT.name}` });
      await again.getByLabel('Approved offer').click();
      await page.getByRole('option', { name: new RegExp(`^${SEEDED_OFFER.literal} `) }).click();
      await again.getByLabel('Confirmation').fill(SEEDED_OFFER.literal);
      await again.getByRole('button', { name: 'Activate terms' }).click();
      const alreadyActive = alertWith(again, ALREADY_ACTIVE_COPY);
      await stepUpIfAsked(page, alreadyActive);
      await expect(alreadyActive).toBeVisible({ timeout: 15_000 });
      await again.getByRole('button', { name: 'Cancel' }).click();
      await expect(activated).toHaveCount(0);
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
