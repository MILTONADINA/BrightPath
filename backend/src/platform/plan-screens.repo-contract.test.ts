/**
 * Feature 36 J091 and J108 on a real database: the plan-feature routes, the
 * owner's contract read and the cancel route, with the real route and MFA
 * guards, grant rows, PrismaService and the whole migration chain (PGlite).
 * Faked: who is signed in, the identity provider's two proofs (second factor,
 * owner step-up) and the release admission of the cancel operation, which no
 * profile carries yet.
 */
import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { MFA_PROOF_MODE_KEY } from '../auth/mfa-proof.decorator';
import {
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
  type ActingSession,
} from '../auth/role-grants/authority-source.ports';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PrismaTenantOwnerRecords } from '../auth/role-grants/tenant-owner-records.store';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  seedSchool,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { OperatorGrantPriceListAuthority } from '../platform-pricing/price-list-authority';
import { PrismaService } from '../prisma/prisma.service';
import { SaasCancellationController } from '../subscriptions/lifecycle/saas-cancellation.controller';
import { SaasCancellationService } from '../subscriptions/lifecycle/saas-cancellation.service';
import { SubscriptionActivationService } from '../tenancy-lifecycle/subscription-activation.service';
import { ReleaseOperationGuard } from '../subscriptions/release/release-operation.guard';
import { setTenantSubscriptionFromTerms } from '../tenancy-lifecycle/subscription-entitlement.helper';
import { OwnerContractController } from './owner-contract.controller';
import { PlanEntitlementController } from './plan-entitlement.controller';
import { PlanEntitlementService } from './plan-entitlement.service';
import { fetchQuotaBreaches } from './platform-quota-breaches.helper';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionAssurance: (_db: unknown, _sub: string, session: string) =>
    Promise.resolve(
      session === 'stepped-up'
        ? {
            elevation: {
              factorId: 'factor',
              elevatedAtMs: Date.now(),
              principalEpoch: 0,
            },
            hasVerifiedFactor: true,
          }
        : { elevation: null, hasVerifiedFactor: false },
    ),
}));

type Caller = {
  sub: string;
  tenant_id: string | null;
  sessionId: string;
  actorSub?: string;
  impersonationSessionId?: string;
};

const DAY = 86_400_000;
const after = (ms: number) => new Date(Date.now() + ms).toISOString();

describe('feature-36 J091 and J108 plan screens on the migration chain', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let caller: Caller;
  let maker: string;
  let checker: string;
  let nobody: string;

  const http = () => request(app.getHttpServer());
  const as = (
    sub: string,
    tenant_id: string | null = null,
    extra: Partial<Caller> = {},
  ) => {
    caller = { sub, tenant_id, sessionId: 'stepped-up', ...extra };
  };
  const rows = <T>(sql: Prisma.Sql) => prisma.$queryRaw<T[]>(sql);

  const profile = (id: string, tenantId: string | null) =>
    prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.profiles (id, tenant_id, email, full_name, status)
      VALUES (${id}::uuid, ${tenantId}::uuid, ${`${id}@example.test`}, 'Test Person', 'active')
      ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, status = 'active'`);

  async function person(tenantId: string | null) {
    const id = randomUUID();
    await prisma.$executeRaw(
      Prisma.sql`INSERT INTO auth.users (id) VALUES (${id}::uuid)`,
    );
    await profile(id, tenantId);
    return id;
  }

  async function operator() {
    const id = await person(null);
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.users (id, email, first_name, last_name)
      VALUES (${id}::uuid, ${`${id}@example.test`}, 'Test', 'Operator')
      ON CONFLICT (id) DO NOTHING`);
    await prisma.access_grants.create({
      data: {
        scope_kind: 'PLATFORM',
        principal_id: id,
        // Publishing needs the approve capability; the drafter holds it too, so
        // only the second-operator rule refuses them.
        operations: ['saas.catalog.manage', 'saas.catalog.approve'],
        role: 'platform_operator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - DAY),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
    return id;
  }

  async function approvedPrice(kind: string, payload: object) {
    const [draft] = await rows<{ id: string }>(Prisma.sql`
      SELECT public.platform_price_draft(${kind}, now() + interval '1 second',
        ${JSON.stringify(payload)}::jsonb, ${maker}::uuid, ${`draft-${kind}`})->'document'->>'id' AS id`);
    const [approved] = await rows<{ document: { ok: boolean } }>(Prisma.sql`
      SELECT public.platform_price_approve(${draft.id}::uuid, ${checker}::uuid,
        ${`approve-${kind}`}) AS document`);
    expect(approved.document).toMatchObject({ ok: true });
  }

  /** One tenant, one school, its owner and a paid, approved school offer. */
  async function contracted(pendingBy?: string, activator = checker) {
    const tenant = await seedTenant(prisma);
    await prisma.tenants.update({
      where: { id: tenant },
      data: { currency: 'KES', status: 'active' },
    });
    const school = await seedSchool(prisma, tenant);
    const owner = await member(school, 'owner', null);
    await prisma.tenant_owner_records.create({
      data: {
        tenant_id: tenant,
        owner_person_id: owner,
        source: 'SELF_SIGNUP',
      },
    });
    const offer = {
      valid_from: after(-DAY),
      valid_to: after(30 * DAY),
      entitlement_ends_at: after(120 * DAY),
      tax_code: 'TEST',
      tax_rate: '0.0000',
      entitlements: {},
      terms_ref: 'TEST-TERMS',
    };
    const [drafted] = await rows<{ document: { ok: boolean } }>(Prisma.sql`
      SELECT public.platform_school_offer_draft((SELECT id FROM public.schools
          WHERE tenant_id = ${tenant}::uuid), ${maker}::uuid, ${`offer-${tenant}`},
        ${JSON.stringify(offer)}::jsonb) AS document`);
    expect(drafted.document).toMatchObject({ ok: true });
    const [link] = await rows<{ offer_id: string }>(Prisma.sql`
      SELECT offer_id FROM public.platform_school_offers WHERE tenant_id = ${tenant}::uuid`);
    const [approved] = await rows<{ document: { ok: boolean } }>(Prisma.sql`
      SELECT public.platform_school_offer_approve(${link.offer_id}::uuid,
        ${checker}::uuid, ${`offer-ok-${tenant}`}) AS document`);
    expect(approved.document).toMatchObject({ ok: true });
    const accepted = await prisma.commercial_offers.findFirstOrThrow({
      where: { id: link.offer_id },
    });
    const now = new Date();
    const effect = randomUUID();
    await prisma.$transaction(async (tx) => {
      await tx.tenant_subscription_terms.create({
        data: {
          tenant_id: tenant,
          offer_id: accepted.id,
          offer_version: accepted.version,
          state: pendingBy ? 'pending_evidence' : 'active',
          evidence_ref: 'RECEIPT-1',
          effect_id: effect,
          intent_id: randomUUID(),
          request_digest: 'a'.repeat(64),
          activated_by: pendingBy ?? activator,
          activated_at: pendingBy ? null : now,
        },
      });
      if (pendingBy) return;
      await setTenantSubscriptionFromTerms(
        tx,
        tenant,
        accepted.entitlement_ends_at!,
        now,
      );
    });
    return { tenant, school, owner, effect, offer: accepted.id };
  }

  /** The provider's verified callback, through the real activation service. */
  const paid = (tenant: string, effect: string) =>
    new SubscriptionActivationService(prisma, {
      verify: () => Promise.resolve('indeterminate'),
      expectedMerchantRef: () => 'MERCHANT',
    }).reconcileCallback({
      merchant_ref: 'MERCHANT',
      tenant_id: tenant,
      effect_id: effect,
      outcome: 'conclusive_paid',
    });

  const endGrant = (operatorId: string) =>
    prisma.access_grants.updateMany({
      where: { principal_id: operatorId },
      data: { effective_to: new Date(Date.now() - 1000) },
    });

  const instances = async (tenant: string) =>
    (
      await rows<{ n: number }>(Prisma.sql`
        SELECT count(*)::int AS n FROM public.plan_instances
        WHERE tenant_id = ${tenant}::uuid`)
    )[0].n;

  async function member(
    school: SeededSchool,
    role: string,
    organizationId: string | null,
  ) {
    const id = await seedUser(prisma, school.tenantId);
    await profile(id, school.tenantId);
    await prisma.user_roles.create({
      data: {
        user_id: id,
        tenant_id: school.tenantId,
        organization_id: organizationId,
        role,
      },
    });
    await secondFactor(id);
    return id;
  }

  /** The provider's verified second factor of the 'stepped-up' session. */
  async function secondFactor(id: string) {
    const factor = randomUUID();
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO auth.mfa_factors (id, user_id, factor_type, status)
      VALUES (${factor}::uuid, ${id}::uuid, 'totp', 'verified')`);
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.bff_session_principals (user_id, epoch)
      VALUES (${id}::uuid, 0) ON CONFLICT DO NOTHING`);
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.auth_mfa_elevations
        (subject_user_id, provider_session_id, factor_id, principal_epoch)
      VALUES (${id}::uuid, 'stepped-up', ${factor}, 0)`);
  }
  const instance = async (tenant: string) =>
    (
      await rows<{ status: string; ends: Date }>(Prisma.sql`
        SELECT status, expires_at AS ends FROM public.plan_instances
        WHERE tenant_id = ${tenant}::uuid`)
    )[0];

  const cancel = async (tenant: string, effective = after(30 * DAY)) => {
    const sub = await prisma.tenant_subscription.findUniqueOrThrow({
      where: { tenant_id: tenant },
    });
    return http().post('/subscription/cancellations').send({
      intent_id: randomUUID(),
      base_version: sub.version,
      effective_at: effective,
      reason: 'Leaving at the end of the term',
    });
  };

  /** A second school in the tenant and an administrator of that school only. */
  async function siblingAdmin(a: { tenant: string; school: SeededSchool }) {
    const siblingId = randomUUID();
    await prisma.$executeRaw(Prisma.sql`
      WITH org AS (
        INSERT INTO public.organizations (id, tenant_id, name, type)
        VALUES (${siblingId}::uuid, ${a.tenant}::uuid, 'Sibling', 'school') RETURNING id)
      INSERT INTO public.schools (tenant_id, organization_id, name)
      SELECT ${a.tenant}::uuid, id, 'Sibling' FROM org`);
    return member(a.school, 'admin', siblingId);
  }

  /** A subscription no contracted plan hangs on, paid to 120 days from now. */
  async function uncontracted() {
    const tenant = await seedTenant(prisma);
    const school = await seedSchool(prisma, tenant);
    const paidUntil = new Date(Date.now() + 120 * DAY);
    await prisma.tenant_subscription.create({
      data: {
        tenant_id: tenant,
        status: 'active',
        current_period_start: new Date(Date.now() - DAY),
        current_period_end: paidUntil,
      },
    });
    const owner = await member(school, 'owner', null);
    return { tenant, school, owner, paidUntil };
  }

  const subscription = (tenant: string) =>
    prisma.tenant_subscription.findUniqueOrThrow({
      where: { tenant_id: tenant },
    });
  const cancellations = (tenant: string) =>
    prisma.subscription_cancellations.count({ where: { tenant_id: tenant } });

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    maker = await operator();
    checker = await operator();
    nobody = await person(null);
    const price = {
      currency: 'KES',
      period: 'term',
      unit_minor: '12345',
      minimum_minor: '700000',
      prepaid: true,
      all_modules: true,
      setup_fee_minor: '0',
      sms_pricing: 'at_cost',
    };
    await approvedPrice('price_list', {
      KENYA: price,
      AFRICA: price,
      WORLD: price,
    });
    await approvedPrice('region_map', { KE: 'KENYA' });
    await approvedPrice('trial_terms', { length_days: 30, sms_allowance: 0 });
    // The versions take effect one second after their draft.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await prisma.plan_definitions.create({
      data: {
        name: 'Screens',
        tier: 'screens',
        status: 'active',
        monthly_price: 0,
        yearly_price: 0,
      },
    });
    await prisma.plan_feature_catalog.create({
      data: { key: 'screens.reports', name: 'Reports', is_active: true },
    });

    const module = await Test.createTestingModule({
      controllers: [
        PlanEntitlementController,
        OwnerContractController,
        SaasCancellationController,
      ],
      providers: [
        PlanEntitlementService,
        OperatorGrantPriceListAuthority,
        SaasCancellationService,
        AuditService,
        AuthoritySourceResolver,
        {
          provide: TENANT_OWNER_RECORD_SOURCE,
          useClass: PrismaTenantOwnerRecords,
        },
        {
          provide: TENANT_OWNER_STEP_UP_SOURCE,
          useValue: {
            latestStepUp: (
              personId: string,
              tenantId: string,
              capability: string,
              _tx: unknown,
              acting: ActingSession,
            ) =>
              Promise.resolve(
                caller.sessionId === 'stepped-up'
                  ? {
                      personId,
                      tenantId,
                      capability,
                      factor: 'TOTP',
                      verifiedAt: acting.now,
                      expiresAt: new Date(acting.now.getTime() + 1),
                    }
                  : null,
              ),
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      ],
    })
      .overrideGuard(ReleaseOperationGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.use(
      (
        req: { user?: Caller; __bff?: boolean },
        _res: unknown,
        next: () => void,
      ) => {
        req.user = { ...caller };
        req.__bff = true;
        next();
      },
    );
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  describe('J091 plan features', () => {
    const draft = () => ({
      plan_tier: 'screens',
      feature_key: 'screens.reports',
      is_enabled: true,
      limit_value: 10,
      effective_at: after(DAY),
      reason: 'Reports for this tier',
      intent_id: randomUUID(),
    });
    const publish = (id: string) =>
      http()
        .post(`/platform/plan-entitlements/${id}/publish`)
        .send({ intent_id: randomUUID() });
    const counts = async () =>
      (
        await rows<{ drafts: number; published: number }>(Prisma.sql`
          SELECT (SELECT count(*)::int FROM public.plan_entitlement_drafts) AS drafts,
            (SELECT count(*)::int FROM public.plan_entitlements WHERE draft_id IS NOT NULL) AS published`)
      )[0];

    it('a granted operator drafts and only a second one publishes', async () => {
      as(maker);
      const made = await http()
        .post('/platform/plan-entitlements')
        .send(draft())
        .expect(201);
      const id = (made.body as { id: string }).id;

      // The drafter.
      await publish(id).expect(403);
      // No live grant.
      as(nobody);
      await publish(id).expect(403);
      // No second-factor proof.
      as(checker, null, { sessionId: 'password-only' });
      await publish(id).expect(403);
      // A support session, by either marker.
      for (const marker of [
        { actorSub: randomUUID() },
        { impersonationSessionId: randomUUID() },
      ]) {
        as(checker, null, marker);
        const refused = await publish(id).expect(403);
        expect(JSON.stringify(refused.body)).toContain('impersonating');
      }
      expect(await counts()).toEqual({ drafts: 1, published: 0 });

      as(checker);
      const done = await publish(id).expect(201);
      expect(done.body).toMatchObject({ published_by: checker, version: 1 });
      expect(await counts()).toEqual({ drafts: 1, published: 1 });
    });

    it('quota breaches read the version in force, as the database view does', async () => {
      const tenant = await seedTenant(prisma);
      const catalog = await prisma.plan_catalog.create({
        data: { name: 'Screens', display_name: 'Screens' },
      });
      await prisma.tenant_subscription.create({
        data: { tenant_id: tenant, plan_id: catalog.id, status: 'active' },
      });
      await prisma.$executeRaw(Prisma.sql`
        INSERT INTO public.usage_counters (tenant_id, counter_key, current_value, period_start)
        VALUES (${tenant}::uuid, 'screens.reports', 50, now() - interval '1 day')`);
      const breaches = async () =>
        (await fetchQuotaBreaches(prisma, new Logger('test')))
          .filter((row) => row.tenant_id === tenant)
          .map((row) => row.limit_value);
      const view = async () =>
        (
          await rows<{ limit_value: number }>(Prisma.sql`
            SELECT limit_value FROM public.current_plan_entitlements
            WHERE plan_tier = 'screens' AND feature_key = 'screens.reports'`)
        ).map((row) => row.limit_value);
      const release = async (limit_value: number) => {
        as(maker);
        const made = await http()
          .post('/platform/plan-entitlements')
          .send({ ...draft(), limit_value, effective_at: after(2500) })
          .expect(201);
        as(checker);
        await publish((made.body as { id: string }).id).expect(201);
        await new Promise((resolve) => setTimeout(resolve, 3000));
      };

      // Only a version that starts tomorrow exists: no limit is in force.
      expect([await view(), await breaches()]).toEqual([[], []]);
      await release(20);
      expect([await view(), await breaches()]).toEqual([[20], [20]]);
      // The later version raises the limit above the use: no breach is left.
      await release(100);
      expect([await view(), await breaches()]).toEqual([[100], []]);
    }, 60_000);

    it('refuses a feature key the catalogue does not hold', async () => {
      const before = await counts();
      as(maker);
      const refused = await http()
        .post('/platform/plan-entitlements')
        .send({ ...draft(), feature_key: 'not.in.catalogue' });
      expect(refused.status).toBeGreaterThanOrEqual(400);
      expect(refused.status).toBeLessThan(500);
      expect(await counts()).toEqual(before);
    });

    it('refuses a draft without grant, proof or in a support session', async () => {
      const before = await counts();
      for (const [sub, extra] of [
        [nobody, {}],
        [maker, { sessionId: 'password-only' }],
        [maker, { actorSub: randomUUID() }],
      ] as const) {
        as(sub, null, extra);
        await http()
          .post('/platform/plan-entitlements')
          .send(draft())
          .expect(403);
      }
      expect(await counts()).toEqual(before);
      for (const route of ['draft', 'publish'] as const)
        expect(
          Reflect.getMetadata(
            MFA_PROOF_MODE_KEY,
            PlanEntitlementController.prototype[route],
          ),
        ).toBe('required');
    });

    it('lists by keyset for the granted operator only', async () => {
      as(maker);
      const list = await http().get('/platform/plan-entitlements').expect(200);
      expect(list.body).toMatchObject({
        operator_id: maker,
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
      });
      const choices = await http()
        .get('/platform/plan-entitlements/choices?kind=feature&limit=100')
        .expect(200);
      expect(choices.body).toMatchObject({ pagination: 'LIVE_KEYSET' });
      as(nobody);
      await http().get('/platform/plan-entitlements').expect(403);
      await http()
        .get('/platform/plan-entitlements/choices?kind=plan')
        .expect(403);
    });
  });

  describe('J108 contracted plan and cancellation', () => {
    const contract = () => http().get('/owner/billing/contract');

    it('the owner reads only the own school contract', async () => {
      const a = await contracted();
      const b = await contracted();
      const teacher = await member(a.school, 'teacher', null);
      as(a.owner, a.tenant);
      const mine = await contract().expect(200);
      expect(mine.body).toMatchObject({
        contract: { school: `School ${a.school.schoolId}`, in_force: true },
      });
      expect(JSON.stringify(mine.body)).not.toContain(b.school.schoolId);

      // Not the owner of record: a colleague, and another tenant's owner who
      // names this tenant (the tenant comes from the session alone).
      as(teacher, a.tenant);
      await contract().expect(403);
      as(b.owner, a.tenant);
      await contract().expect(403);
      as(a.owner, a.tenant, { sessionId: 'password-only' });
      await contract().expect(403);
      as(a.owner, a.tenant, { actorSub: randomUUID() });
      await contract().expect(403);
    });

    it('answers no contract for an owner without one', async () => {
      const tenant = await seedTenant(prisma);
      const school = await seedSchool(prisma, tenant);
      const owner = await member(school, 'owner', null);
      await prisma.tenant_owner_records.create({
        data: {
          tenant_id: tenant,
          owner_person_id: owner,
          source: 'SELF_SIGNUP',
        },
      });
      as(owner, tenant);
      const none = await contract().expect(200);
      expect(none.body).toEqual({ contract: null });
    });

    it('cancels for the owner and stays in force until the effective time', async () => {
      const a = await contracted();
      const effective = after(30 * DAY);
      as(a.owner, a.tenant);
      expect((await cancel(a.tenant, effective)).status).toBe(201);
      expect(await instance(a.tenant)).toEqual({
        status: 'cancelled',
        ends: new Date(effective),
      });
      const view = await contract().expect(200);
      expect(view.body).toMatchObject({
        contract: { status: 'cancelled', in_force: true },
      });
    });

    it.each([
      ['admin', 'its own school'],
      ['school_admin', 'the whole tenant'],
    ])('cancels for an %s of %s', async (role, where) => {
      const a = await contracted();
      const admin = await member(
        a.school,
        role,
        where === 'its own school' ? a.school.schoolId : null,
      );
      as(admin, a.tenant);
      expect((await cancel(a.tenant)).status).toBe(201);
      expect((await instance(a.tenant)).status).toBe('cancelled');
    });

    it('a verified payment takes effect once after the activator lost the grant', async () => {
      const activator = await operator();
      const a = await contracted(activator);
      expect(await instances(a.tenant)).toBe(0);
      await endGrant(activator);
      expect(await paid(a.tenant, a.effect)).toBe('activated');
      expect(await paid(a.tenant, a.effect)).toBe('ignored');
      expect(await instances(a.tenant)).toBe(1);
      expect((await instance(a.tenant)).status).toBe('contracted');
    });

    it('a payment for a retired offer issues nothing', async () => {
      const a = await contracted(await operator());
      await prisma.commercial_offers.updateMany({
        where: { id: a.offer },
        data: { state: 'retired' },
      });
      await expect(paid(a.tenant, a.effect)).rejects.toThrow(
        'SAAS.PLAN.APPROVED_TERMS_REQUIRED',
      );
      expect(await instances(a.tenant)).toBe(0);
    });

    it('an immediate activation by an operator without a grant is refused', async () => {
      const gone = await operator();
      await endGrant(gone);
      await expect(contracted(undefined, gone)).rejects.toThrow(
        'SAAS.PLAN.ACTIVATION_NOT_GRANTED',
      );
    });

    it('the owner, not an admin, can cancel when the school is archived', async () => {
      const a = await contracted();
      const admin = await member(a.school, 'admin', null);
      await prisma.schools.updateMany({
        where: { tenant_id: a.tenant, organization_id: a.school.schoolId },
        data: { archived_at: new Date() },
      });
      as(admin, a.tenant);
      expect((await cancel(a.tenant)).status).toBe(403);
      as(a.owner, a.tenant);
      expect((await cancel(a.tenant)).status).toBe(201);
    });

    it('refuses every other caller and writes nothing', async () => {
      const a = await contracted();
      const b = await contracted();
      const teacher = await member(a.school, 'teacher', null);
      const siblingId = randomUUID();
      await prisma.$executeRaw(Prisma.sql`
        WITH org AS (
          INSERT INTO public.organizations (id, tenant_id, name, type)
          VALUES (${siblingId}::uuid, ${a.tenant}::uuid, 'Sibling', 'school') RETURNING id)
        INSERT INTO public.schools (tenant_id, organization_id, name)
        SELECT ${a.tenant}::uuid, id, 'Sibling' FROM org`);
      const sibling = await member(a.school, 'admin', siblingId);

      as(teacher, a.tenant);
      expect((await cancel(a.tenant)).status).toBe(403);
      as(sibling, a.tenant);
      expect((await cancel(a.tenant)).status).toBe(403);
      // Another tenant's owner acts on the own subscription only.
      as(b.owner, b.tenant);
      expect((await cancel(b.tenant)).status).toBe(201);
      as(a.owner, a.tenant, { actorSub: randomUUID() });
      expect((await cancel(a.tenant)).status).toBe(403);

      expect((await instance(a.tenant)).status).toBe('contracted');
      expect(
        await prisma.subscription_cancellations.count({
          where: { tenant_id: a.tenant },
        }),
      ).toBe(0);
    });

    it('refuses a sibling administrator without a contracted plan', async () => {
      const a = await uncontracted();
      as(await siblingAdmin(a), a.tenant);
      const refused = await cancel(a.tenant);
      expect(refused.status).toBe(403);
      expect(JSON.stringify(refused.body)).toContain(
        'SAAS.PLAN.CANCELLATION_NOT_GRANTED',
      );
      expect((await subscription(a.tenant)).status).toBe('active');
      expect(await cancellations(a.tenant)).toBe(0);
      // A second school in the tenant does not stop the tenant-wide owner.
      as(a.owner, a.tenant);
      expect((await cancel(a.tenant)).status).toBe(201);
    });

    it('writes the period end and never moves a paid end later', async () => {
      const a = await uncontracted();
      as(a.owner, a.tenant);
      expect((await cancel(a.tenant, after(121 * DAY))).status).toBe(422);
      expect((await subscription(a.tenant)).current_period_end).toEqual(
        a.paidUntil,
      );
      expect(await cancellations(a.tenant)).toBe(0);
      const earlier = after(30 * DAY);
      expect((await cancel(a.tenant, earlier)).status).toBe(201);
      expect((await subscription(a.tenant)).current_period_end).toEqual(
        new Date(earlier),
      );
    });

    it('gives a stored answer only to a person who may still cancel', async () => {
      const a = await contracted();
      const admin = await member(a.school, 'admin', a.school.schoolId);
      const sibling = await siblingAdmin(a);
      const body = {
        intent_id: randomUUID(),
        base_version: (await subscription(a.tenant)).version,
        effective_at: after(30 * DAY),
        reason: 'Leaving at the end of the term',
      };
      const send = (key?: string) => {
        const call = http().post('/subscription/cancellations');
        return (key ? call.set('X-Idempotency-Key', key) : call).send(body);
      };
      const key = randomUUID();
      as(admin, a.tenant);
      await send(key).expect(201);
      // The same intent, and then a second cancellation, by another school.
      as(sibling, a.tenant);
      await send().expect(403);
      expect((await cancel(a.tenant)).status).toBe(403);
      // The author's own stored answer, while and after the role is held.
      as(admin, a.tenant);
      const again = await send(key).expect(201);
      expect(JSON.stringify(again.body)).toContain('"replayed":true');
      await prisma.user_roles.deleteMany({ where: { user_id: admin } });
      await prisma.user_roles.create({
        data: {
          user_id: admin,
          tenant_id: a.tenant,
          organization_id: a.school.schoolId,
          role: 'teacher',
        },
      });
      await send(key).expect(403);
      await send().expect(403);
      expect(await cancellations(a.tenant)).toBe(1);
    });

    /** Runs `meanwhile` after the route's guards, before the writing transaction. */
    const afterTheRequestBegan = (meanwhile: () => Promise<unknown>) => {
      type Run = (...args: unknown[]) => Promise<unknown>;
      const client = prisma as unknown as { $transaction: Run };
      const original = client.$transaction;
      const restore = () => {
        client.$transaction = original;
      };
      client.$transaction = async (...args: unknown[]) => {
        restore();
        await meanwhile();
        return original.apply(prisma, args);
      };
      return { mockRestore: restore };
    };

    async function cancellable() {
      const a = await uncontracted();
      const before = await subscription(a.tenant);
      const key = randomUUID();
      const body = {
        intent_id: randomUUID(),
        base_version: before.version,
        effective_at: after(30 * DAY),
        reason: 'Leaving at the end of the term',
      };
      const send = () =>
        http()
          .post('/subscription/cancellations')
          .set('X-Idempotency-Key', key)
          .send(body);
      const untouched = async () => {
        expect(await cancellations(a.tenant)).toBe(0);
        expect((await subscription(a.tenant)).version).toBe(before.version);
      };
      as(a.owner, a.tenant);
      return { ...a, send, untouched };
    }

    it('refuses when the authority ended after the request began', async () => {
      const a = await cancellable();
      const setRole = (role: string) =>
        prisma.user_roles.updateMany({
          where: { user_id: a.owner, tenant_id: a.tenant },
          data: { role },
        });
      const spy = afterTheRequestBegan(() => setRole('teacher'));
      const refused = await a.send();
      spy.mockRestore();
      expect(refused.status).toBe(403);
      expect(JSON.stringify(refused.body)).toContain(
        'SAAS.PLAN.CANCELLATION_NOT_GRANTED',
      );
      await a.untouched();
      // The key and the intent stay free.
      await setRole('owner');
      await a.send().expect(201);
    });

    it.each([
      ['ran out', Prisma.sql`elevated_at = now() - interval '16 minutes'`],
      ['was revoked', Prisma.sql`revoked_at = clock_timestamp()`],
    ])(
      'refuses when the second factor %s after the request began',
      async (_what, change) => {
        const a = await cancellable();
        const spy = afterTheRequestBegan(() =>
          prisma.$executeRaw(Prisma.sql`
            UPDATE public.auth_mfa_elevations SET ${change}
            WHERE subject_user_id = ${a.owner}::uuid`),
        );
        const refused = await a.send();
        spy.mockRestore();
        expect(refused.status).toBe(403);
        expect(JSON.stringify(refused.body)).toContain(
          'SECURITY.STEP_UP.REQUIRED',
        );
        await a.untouched();
        await prisma.$executeRaw(Prisma.sql`
          DELETE FROM public.auth_mfa_elevations
          WHERE subject_user_id = ${a.owner}::uuid`);
        await secondFactor(a.owner);
        await a.send().expect(201);
        // The stored answer passes the same live read.
        as(a.owner, a.tenant, { sessionId: 'another-session' });
        await a.send().expect(403);
      },
    );

    it('the database refuses every cancellation without the authority', async () => {
      const contract = await contracted();
      const plain = await uncontracted();
      for (const a of [contract, plain]) {
        const sibling = await siblingAdmin(a);
        const sub = await subscription(a.tenant);
        const insert = (actor: string, kind = 'school_admin') =>
          prisma.subscription_cancellations.create({
            data: {
              tenant_id: a.tenant,
              subscription_id: sub.id,
              intent_id: randomUUID(),
              request_digest: 'a'.repeat(64),
              // Not the stored end: the check must not depend on it.
              effective_at: new Date(Date.now() + 10 * DAY),
              requested_at: new Date(),
              reason: 'Direct write',
              base_version: sub.version,
              actor_user_id: actor,
              actor_kind: kind,
              consequences: {},
            },
          });
        await expect(insert(sibling)).rejects.toThrow(
          'SAAS.PLAN.CANCELLATION_NOT_GRANTED',
        );
        await expect(insert(a.owner, 'operator')).rejects.toThrow(
          'SAAS.PLAN.CANCELLATION_NOT_GRANTED',
        );
        expect(await cancellations(a.tenant)).toBe(0);
      }
    });
  });
});
