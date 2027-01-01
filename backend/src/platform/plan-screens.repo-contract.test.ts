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
import { PurposeElevationInterceptor } from '../auth/web-credentials/purpose-elevation.interceptor';
import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import { SessionElevationTenancyLifecycleStepUp } from '../tenancy-lifecycle/session-elevation-step-up.adapter';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { MFA_PROOF_MODE_KEY } from '../auth/mfa-proof.decorator';
import { rosterFixture } from '../auth/role-grants/authority-source.spec-helper';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { planScreensGrants } from './plan-screens-grants.spec-helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
  type ActingSession,
} from '../auth/role-grants/authority-source.ports';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PrismaTenantOwnerRecords } from '../auth/role-grants/tenant-owner-records.store';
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
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { CommercialOfferController } from '../tenancy-lifecycle/commercial-offer.controller';
import { TenantSubscriptionTermsController } from '../tenancy-lifecycle/tenant-subscription-terms.controller';
import { TenantTrialService } from '../tenancy-lifecycle/tenant-trial.service';
import { COLLECTION_EVIDENCE } from '../tenancy-lifecycle/collection-evidence.port';
import { RolesGuard } from '../auth/roles.guard';
import { BillingCatalogController } from '../billing/billing-catalog.controller';
import { BillingCatalogService } from '../billing/billing-catalog.service';
import { PlanTemplatesController } from '../entitlements/plan-templates.controller';
import { PlanTemplatesService } from '../entitlements/plan-templates.service';
import { ActivationOffersService } from '../tenancy-lifecycle/activation-offers.service';
import { CommercialOfferService } from '../tenancy-lifecycle/commercial-offer.service';
import { offerTermsDigest } from '../tenancy-lifecycle/commercial-offer-terms.helper';
import { requireOfferAsTerms } from '../tenancy-lifecycle/offer-verdict.helper';
import { PlanEntitlementWriteGuard } from './plan-entitlement-write.guard';
import { FeatureCatalogueController } from '../tenancy-lifecycle/feature-catalogue.controller';
import { FeatureCatalogueService } from '../tenancy-lifecycle/feature-catalogue.service';
import {
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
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
  // `mockPlanProofEnds`: fresh at the door, gone when the transaction reads it.
  loadSessionAssurance: (db: object, _sub: string, session: string) =>
    Promise.resolve(
      session === 'stepped-up' &&
        !(
          (globalThis as { mockPlanProofEnds?: object }).mockPlanProofEnds &&
          (globalThis as { mockPlanProofEnds?: object }).mockPlanProofEnds !==
            db
        )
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
  role?: string;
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
  let rosterAvailable = true;
  /** People whose signed entry lost both catalogue duties. */
  const dutyless = new Set<string>();
  /** Puts back what one test changed about a person. */
  const onTestDone: (() => Promise<void>)[] = [];
  afterEach(async () => {
    for (const undo of onTestDone.splice(0)) await undo();
  });
  let reissueRoster: (sequence: number) => void = () => undefined;
  let proof = 'fresh';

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
  async function contracted(
    pendingBy?: string,
    activator = checker,
    entitlements = {},
  ) {
    const tenant = await seedTenant(prisma);
    await prisma.tenants.update({
      where: { id: tenant },
      data: { currency: 'KES', status: 'active' },
    });
    const school = await seedSchool(prisma, tenant);
    const owner = Object.keys(entitlements).length
      ? await seedUser(prisma, tenant)
      : await member(school, 'owner', null);
    await profile(owner, tenant);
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
      entitlements,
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
    return id;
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
      data: {
        key: 'screens.reports',
        name: 'Reports',
        is_active: true,
        price_minor: 100n,
      },
    });

    await prisma.$executeRaw(
      Prisma.sql`UPDATE public.plan_feature_catalog SET currency = 'KES' WHERE key = 'screens.reports'`,
    );
    // J111: the signed roster names the two duties; `nobody` is not on it.
    const issue = (sequence: number) =>
      rosterFixture({
        sequence,
        issuedAt: new Date(Date.now() - DAY / 2),
        expiresAt: new Date(Date.now() + DAY / 2),
        rawEntries: [maker, checker].map((person_id) => ({
          person_id,
          capabilities: dutyless.has(person_id)
            ? ['saas.trial.start']
            : [
                'saas.feature_catalog.draft',
                'saas.feature_catalog.publish',
                'saas.catalog.manage',
                'saas.catalog.approve',
                'saas.activate',
              ],
          effective_from: new Date(Date.now() - DAY / 2).toISOString(),
          expires_at: new Date(Date.now() + DAY / 2).toISOString(),
          revoked: false,
        })),
      }).current();
    let roster = issue(1);
    reissueRoster = (sequence) => {
      roster = issue(sequence);
    };

    const module = await Test.createTestingModule({
      controllers: [
        PlanEntitlementController,
        FeatureCatalogueController,
        OwnerContractController,
        SaasCancellationController,
        BillingCatalogController,
        PlanTemplatesController,
        CommercialOfferController,
        TenantSubscriptionTermsController,
      ],
      providers: [
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            context: {
              policy: { sessionHandle: () => 'test' },
              store: {
                load: () =>
                  Promise.resolve({
                    binding: {
                      userId: caller.sub,
                      tenantId: caller.tenant_id,
                      sessionId: caller.sessionId,
                      generation: 1,
                    },
                  }),
              },
              crypto: { digestHandle: () => 'test' },
            },
            purposeElevation: {
              isElevated: (_ctx: object, purpose: string, _tx?: unknown) =>
                Promise.resolve(
                  purpose === 'PLATFORM_TENANT_LIFECYCLE' &&
                    (proof === 'fresh' || (proof === 'lapses' && !_tx)) &&
                    caller.sessionId === 'stepped-up',
                ),
            },
          },
        },
        PurposeElevationInterceptor,
        IdempotencyInterceptor,
        PlanEntitlementService,
        FeatureCatalogueService,
        PlanEntitlementWriteGuard,
        BillingCatalogService,
        PlanTemplatesService,
        CommercialOfferService,
        ActivationOffersService,
        SubscriptionActivationService,
        {
          provide: COLLECTION_EVIDENCE,
          useValue: {
            verify: () => Promise.resolve('indeterminate'),
            expectedMerchantRef: () => 'MERCHANT',
          },
        },
        { provide: TenantTrialService, useValue: {} },
        {
          provide: SubscriptionCacheService,
          useValue: { invalidateTenantCache: () => Promise.resolve() },
        },
        RolesGuard,
        TenancyLifecycleAuthority,
        ...planScreensGrants,
        {
          provide: TENANCY_LIFECYCLE_STEP_UP,
          useClass: SessionElevationTenancyLifecycleStepUp,
        },
        {
          provide: OPERATOR_ROSTER_SOURCE,
          useValue: {
            current: () => Promise.resolve(rosterAvailable ? roster : null),
          },
        },
        {
          provide: OPERATOR_ROSTER_MARK,
          useValue: new PrismaOperatorRosterMark(prisma),
        },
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
      ],
    })
      .overrideGuard(ReleaseOperationGuard)
      .useValue({ canActivate: () => true })
      // The identity provider's recent sign-in is faked like the other proofs.
      .overrideGuard(RecentReauthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.use(
      (
        req: { user?: Caller; __bff?: boolean },
        _res: unknown,
        next: () => void,
      ) => {
        req.user = Object.assign({ userId: caller.sub }, caller);
        req.__bff = true;
        next();
      },
    );
    app.useGlobalInterceptors(
      module.get(PurposeElevationInterceptor),
      module.get(IdempotencyInterceptor),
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

  describe('J111 feature catalogue', () => {
    const feature = (action = 'OFFER') => ({
      action,
      key: 'catalogue.library',
      price_minor: '0',
      currency: 'KES',
      name: 'Library',
      kind: 'MODULE',
      reason: 'Schools asked for it',
      intent_id: randomUUID(),
    });
    const post = (body: object) =>
      http().post('/platform/feature-catalogue').send(body);
    const publish = (id: string) =>
      http()
        .post(`/platform/feature-catalogue/${id}/publications`)
        .send({ intent_id: randomUUID() });
    const offered = async () => {
      as(maker);
      const res = await http()
        .get('/platform/plan-entitlements/choices')
        .query({ kind: 'feature' })
        .expect(200);
      return (res.body as { items: { value: string }[] }).items.map(
        (i) => i.value,
      );
    };

    it('rejects a role label and school grants in either tenant for every catalogue route', async () => {
      const url = '/platform/feature-catalogue';
      const deny = async () => {
        await http().get(url).expect(403);
        await post(feature()).expect(403);
        await publish(randomUUID()).expect(403);
      };
      as(nobody, null, { role: 'platform_admin' });
      await deny();
      const tenant = await seedTenant(prisma);
      const school = await seedSchool(prisma, tenant);
      const principal = await seedUser(prisma, tenant);
      await profile(principal, tenant);
      await prisma.access_grants.create({
        data: {
          principal_id: principal,
          role: 'school_administrator',
          status: 'ACTIVE',
          tenant_id: tenant,
          organization_id: school.schoolId,
          scope_kind: 'SCHOOL',
          operations: ['saas.catalog.manage'],
          effective_from: new Date(Date.now() - DAY),
          granted_by: randomUUID(),
          intent_id: randomUUID(),
          request_digest: 'a'.repeat(64),
          grant_key: 'b'.repeat(64),
        },
      });
      as(principal, tenant);
      await deny();
      as(principal, await seedTenant(prisma));
      await deny();
    });

    it('AC1 reads before a mark, rechecks both intents before replay and retries once', async () => {
      for (const method of ['draft', 'publish']) {
        expect(
          elevationPurposeFor(FeatureCatalogueController.name, method),
        ).toBe('PLATFORM_TENANT_LIFECYCLE');
      }
      const url = '/platform/feature-catalogue';
      as(maker);
      await http().get(url).expect(200);
      let path = url;
      let body: { intent_id: string } = Object.assign(feature(), {
        key: 'retry',
      });
      const send = () =>
        http().post(path).set('Idempotency-Key', body.intent_id).send(body);
      for (const actor of [maker, checker]) {
        for (const denied of [nobody, await operator()]) {
          as(denied);
          await send().expect(403);
        }
        as(actor, null, { actorSub: nobody });
        await send().expect(403);
        as(actor);
        for (proof of ['missing', 'expired']) await send().expect(403);
        proof = 'fresh';
        const result = await send().expect(201);
        expect((await send().expect(201)).body).toEqual(result.body);
        proof = 'expired';
        await send().expect(403);
        proof = 'fresh';
        rosterAvailable = false;
        await send().expect(403);
        rosterAvailable = true;
        await endGrant(actor);
        await send().expect(403);
        await prisma.access_grants.updateMany({
          where: { principal_id: actor },
          data: { effective_to: null },
        });
        path = `${url}/${result.body.id as string}/publications`;
        body = { intent_id: randomUUID() };
      }
      expect(
        await rows(
          Prisma.sql`SELECT state FROM public.plan_feature_versions WHERE feature_key='retry' ORDER BY state`,
        ),
      ).toEqual([{ state: 'DRAFT' }, { state: 'PUBLISHED' }]);
    }, 60000);

    it('AC2 keeps an unpriced draft out of publication, choices and plan drafts', async () => {
      as(maker);
      const { body } = await post({
        ...feature(),
        key: 'unpriced',
        price_minor: undefined,
        currency: undefined,
      }).expect(201);
      as(checker);
      const failed = await publish(body.id as string).expect(409);
      expect(JSON.stringify(failed.body)).toContain('Library');
      expect(await offered()).not.toContain('unpriced');
      const denied = await http()
        .post('/platform/plan-entitlements')
        .send({
          feature_key: 'unpriced',
          plan_tier: 'screens',
          is_enabled: true,
          intent_id: randomUUID(),
          effective_at: after(DAY),
          reason: 'Missing price',
        })
        .expect(409);
      expect(JSON.stringify(denied.body)).toContain('unpriced');
    });

    it('offers a published feature to a plan, which can then be published', async () => {
      as(maker);
      const { body: drafted } = await post(feature()).expect(201);
      expect(await offered()).not.toContain('catalogue.library');
      await publish(drafted.id as string).expect(403); // the drafter
      as(checker);
      const { body: published } = await publish(drafted.id as string).expect(
        201,
      );
      expect(published).toMatchObject({
        price_minor: '0',
        currency: 'KES',
        drafted_by: maker,
        published_by: checker,
        version: 1,
      });
      expect(await offered()).toContain('catalogue.library');

      const { body: plan } = await http()
        .post('/platform/plan-entitlements')
        .send({
          plan_tier: 'screens',
          feature_key: 'catalogue.library',
          is_enabled: true,
          effective_at: after(DAY),
          reason: 'Library for this tier',
          intent_id: randomUUID(),
        })
        .expect(201);
      as(checker);
      const approved = await http()
        .post(`/platform/plan-entitlements/${plan.id as string}/publish`)
        .send({ intent_id: randomUUID() })
        .expect(201);
      const school = await contracted(undefined, checker, {
        [approved.body.feature_key as string]: true,
      });
      as(school.owner, school.tenant);
      const owner = await http().get('/owner/billing/contract').expect(200);
      expect(owner.body).toMatchObject({
        contract: { features: ['catalogue.library'] },
      });
    });

    it('refuses no duty and no step-up, and writes nothing', async () => {
      const count = async () =>
        (
          await rows<{ n: number }>(
            Prisma.sql`SELECT count(*)::int AS n FROM public.plan_feature_versions`,
          )
        )[0].n;
      const before = await count();
      as(nobody);
      await post(feature()).expect(403);
      as(maker, null, { sessionId: 'plain' });
      await post(feature()).expect(403);
      expect(await count()).toBe(before);
    });

    const reads = () => http().get('/platform/feature-catalogue');

    it('shows the catalogue only to a live holder of a signed duty, on every read', async () => {
      as(nobody);
      await reads().expect(403);
      as(await operator()); // a live grant, never on the roster
      await reads().expect(403);
      as(maker, null, { actorSub: nobody });
      await reads().expect(403);
      as(maker);
      await reads().expect(200);
      rosterAvailable = false;
      await reads().expect(403);
      rosterAvailable = true;
      await reads().expect(200);
      dutyless.add(maker);
      reissueRoster(2);
      await reads().expect(403);
      as(checker);
      await reads().expect(200);
      dutyless.clear();
      reissueRoster(3);
      as(maker);
      await post({ ...feature(), key: 'marks.three' }).expect(201);
      reissueRoster(2); // an older signed roster never reads again
      await reads().expect(403);
      reissueRoster(3); // the same number with other bytes neither
      await reads().expect(403);
      reissueRoster(4);
      await reads().expect(200);
      await endGrant(maker);
      await reads().expect(403);
      await prisma.access_grants.updateMany({
        where: { principal_id: maker },
        data: { effective_to: null },
      });
      await reads().expect(200);
    });

    /** One feature published through the two operators. */
    const publishFeature = async (key: string, price: string, code: string) => {
      as(maker);
      const { body } = await post({
        ...feature(),
        key,
        name: key,
        price_minor: price,
        currency: code,
      }).expect(201);
      as(checker);
      await publish(body.id as string).expect(201);
    };

    it('answers the builder key, name, minor units and currency, by ownership', async () => {
      await publishFeature('kes.labs', '150050', 'KES');
      const { owner, tenant } = await contracted();
      const list = () => http().get('/feature-catalog');
      as(owner, tenant);
      const { body } = await list().expect(200);
      expect(
        (body as { key: string }[]).find((row) => row.key === 'kes.labs'),
      ).toEqual({
        key: 'kes.labs',
        name: 'kes.labs',
        price_minor: '150050',
        currency: 'KES',
      });
      as(owner, tenant, { actorSub: nobody });
      await list().expect(403);
      const colleague = await seedUser(prisma, tenant);
      await profile(colleague, tenant);
      as(colleague, tenant, { role: 'owner' });
      await list().expect(403);
      await prisma.tenant_owner_records.updateMany({
        where: { tenant_id: tenant },
        data: { ended_at: new Date() },
      });
      as(owner, tenant);
      await list().expect(403);
    });

    const mixed = { 'kes.labs': true, 'usd.maps': true };

    it('refuses a template of two currencies and names the one of a single-currency one', async () => {
      await publishFeature('usd.maps', '2000', 'USD');
      const templates = new PlanTemplatesService(prisma);
      await expect(
        templates.create({ name: 'Mixed', features: mixed }),
      ).rejects.toThrow();
      const made = await templates.create({
        name: 'Kenya',
        features: { 'kes.labs': true, 'usd.maps': false },
      });
      expect(made).toMatchObject({ currency: 'KES' });
      await expect(
        templates.update(made.id, { features: mixed }),
      ).rejects.toThrow();
    });

    const offerOf = (
      tenant: string,
      entitlements: Record<string, unknown>,
    ) => ({
      offer_key: `one-${randomUUID().slice(0, 8)}`,
      plan_code: 'screens',
      eligible_tenant_id: tenant,
      country_code: 'KE',
      currency: 'KES',
      price_amount: '100.00',
      billing_period: 'term',
      tax_code: 'TEST',
      tax_rate: '0.0000',
      entitlements,
      terms_ref: 'TEST-TERMS',
      valid_from: after(-DAY),
      valid_to: after(30 * DAY),
      entitlement_ends_at: after(120 * DAY),
      intent_id: randomUUID(),
    });

    let administrator: string;
    beforeAll(async () => {
      administrator = await operator();
      await prisma.user_roles.create({
        data: { user_id: administrator, role: 'platform_admin' },
      });
    });
    const templatesHttp = () => {
      // The template routes are admitted by the role label (dev's rule).
      const admin = { role: 'platform_admin' };
      return {
        create: (body: object) => {
          as(administrator, null, admin);
          return http().post('/plan-templates').send(body);
        },
        update: (id: string, body: object) => {
          as(administrator, null, admin);
          return http().patch(`/plan-templates/${id}`).send(body);
        },
        duplicate: (id: string) => {
          as(administrator, null, admin);
          return http().post(`/plan-templates/${id}/duplicate`).send({});
        },
      };
    };
    const template = async (id: string) =>
      (
        await rows<{
          status: string;
          currency: string | null;
          pricing: object;
          features: object;
          feature_versions: Record<string, string>;
        }>(Prisma.sql`SELECT status, currency, pricing, features, feature_versions
          FROM public.plan_templates WHERE id = ${id}::uuid`)
      )[0];
    const versionOf = async (key: string) =>
      (
        await rows<{
          id: string;
        }>(Prisma.sql`SELECT id FROM public.plan_feature_versions
          WHERE feature_key = ${key} AND state = 'PUBLISHED' ORDER BY version DESC LIMIT 1`)
      )[0].id;

    it('never relabels the stored amount of a template', async () => {
      await publishFeature('meaning.one', '1000', 'KES');
      const api = templatesHttp();
      const amounts = {
        base_monthly_minor: '1000',
        base_annual_minor: '12000',
      };
      const made = await api
        .create({
          name: 'Held',
          status: 'active',
          features: { 'meaning.one': true },
          pricing: amounts,
        })
        .expect(201);
      const id = (made.body as { id: string }).id;
      const first = await versionOf('meaning.one');
      expect(await template(id)).toMatchObject({
        currency: 'KES',
        feature_versions: { 'meaning.one': first },
      });
      // An active template uses the feature: no other currency for it.
      const publishAs = async (price: string, currency: string) => {
        as(maker);
        const { body } = await post({
          ...feature(),
          key: 'meaning.one',
          price_minor: price,
          currency,
        }).expect(201);
        as(checker);
        return publish(body.id as string);
      };
      const refused = await publishAs('2500', 'USD');
      expect(refused.status).toBe(409);
      expect(JSON.stringify(refused.body)).toContain('CURRENCY_IN_USE');
      // A new price in the same currency is a new version; the template keeps its own.
      expect((await publishAs('2000', 'KES')).status).toBe(201);
      expect((await template(id)).feature_versions).toEqual({
        'meaning.one': first,
      });
      // Out of use, the currency may change; nothing on the template moves.
      await api.update(id, { status: 'archived' }).expect(200);
      expect((await publishAs('2500', 'USD')).status).toBe(201);
      const kept = {
        currency: 'KES',
        pricing: amounts,
        feature_versions: { 'meaning.one': first },
      };
      // Status alone: it cannot go back into use, and keeps its meaning.
      await api
        .update(id, { status: 'active' })
        .expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));
      await api.update(id, { status: 'draft' }).expect(200);
      expect(await template(id)).toMatchObject(kept);
      // Each column alone, by direct SQL.
      for (const set of [
        Prisma.sql`currency = 'USD'`,
        Prisma.sql`currency = NULL`,
        Prisma.sql`status = 'active'`,
      ])
        await expect(
          prisma.$executeRaw(
            Prisma.sql`UPDATE public.plan_templates SET ${set} WHERE id = ${id}::uuid`,
          ),
        ).rejects.toThrow(/SAAS\./);
      await prisma.$executeRaw(
        Prisma.sql`UPDATE public.plan_templates SET feature_versions = '{}' WHERE id = ${id}::uuid`,
      );
      await prisma.$executeRaw(
        Prisma.sql`UPDATE public.plan_templates SET pricing = ${JSON.stringify(amounts)}::jsonb WHERE id = ${id}::uuid`,
      );
      expect(await template(id)).toMatchObject(kept);
      // Features changed with the old amount: refused, the amount is KES.
      await api
        .update(id, { features: { 'meaning.one': true, 'usd.maps': true } })
        .expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));
      // A copy keeps the source's amount, so it cannot silently become USD.
      await api
        .duplicate(id)
        .expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));
      expect(await template(id)).toMatchObject(kept);
    });

    it('stores the currency of a plan priced by seats alone, and refuses none', async () => {
      const api = templatesHttp();
      const body = {
        name: 'Seats',
        parameters: { max_seats: 500 },
        pricing: { base_monthly_minor: '50000', base_annual_minor: '600000' },
      };
      await api
        .create(body)
        .expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));
      const made = await api.create({ ...body, currency: 'UGX' }).expect(201);
      const id = (made.body as { id: string }).id;
      expect((await template(id)).currency).toBe('UGX');
      // The currency never changes alone.
      await api
        .update(id, { currency: 'KES' })
        .expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));
      expect((await template(id)).currency).toBe('UGX');
    });

    it('keeps three decimals of a dinar through HTTP and storage', async () => {
      await publishFeature('tnd.precise', '1235', 'TND');
      const [stored] = await rows<{ price_minor: bigint; currency: string }>(
        Prisma.sql`SELECT price_minor, currency FROM public.plan_feature_catalog
          WHERE key = 'tnd.precise'`,
      );
      expect(stored).toEqual({ price_minor: 1235n, currency: 'TND' });
      const { owner, tenant } = await contracted();
      as(owner, tenant);
      const { body } = await http().get('/feature-catalog').expect(200);
      expect(body).toContainEqual({
        key: 'tnd.precise',
        name: 'tnd.precise',
        price_minor: '1235',
        currency: 'TND',
      });
      as(maker);
      for (const bad of [
        { price_minor: '1.235', currency: 'TND' },
        { price_minor: '100', currency: 'JPY' },
      ])
        await post({ ...feature(), key: 'tnd.bad', ...bad }).expect((res) =>
          expect(res.status).toBeGreaterThanOrEqual(400),
        );
      const offers = new CommercialOfferService(prisma);
      const dinar = await seedTenant(prisma);
      const drafted = await offers.createDraft(maker, {
        ...offerOf(dinar, { 'tnd.precise': true }),
        country_code: 'TN',
        currency: 'TND',
        price_amount: '2250.765',
      } as never);
      expect(drafted.price_amount?.toString()).toBe('2250.765');
      await expect(
        offers.createDraft(maker, {
          ...offerOf(dinar, {}),
          price_amount: '10.005',
        } as never),
      ).rejects.toThrow(/representable/);
    });

    it('publishes only the newest draft of a tier and feature', async () => {
      await publishFeature('newest.only', '100', 'KES');
      const body = (reason: string) => ({
        plan_tier: 'screens',
        feature_key: 'newest.only',
        is_enabled: true,
        effective_at: after(5 * DAY),
        reason,
        intent_id: randomUUID(),
      });
      as(maker);
      const older = await keyedPost(
        '/platform/plan-entitlements',
        body('a'),
      ).expect(201);
      const newer = await keyedPost(
        '/platform/plan-entitlements',
        body('b'),
      ).expect(201);
      // The list says which one is gone, so the screen offers no older draft.
      const listed = await request(app.getHttpServer())
        .get('/platform/plan-entitlements?limit=100')
        .expect(200);
      const flags = new Map(
        (listed.body.items as { id: string; superseded: boolean }[]).map(
          (row) => [row.id, row.superseded],
        ),
      );
      expect(flags.get(older.body.id as string)).toBe(true);
      expect(flags.get(newer.body.id as string)).toBe(false);
      as(checker);
      const approval = { intent_id: randomUUID() };
      const refused = await keyedPost(
        `/platform/plan-entitlements/${older.body.id as string}/publish`,
        approval,
      ).expect(409);
      expect(JSON.stringify(refused.body)).toContain('SUPERSEDED');
    });

    it('refuses an offer of two currencies at the draft, the approval and the acceptance', async () => {
      const offers = new CommercialOfferService(prisma);
      const tenant = await seedTenant(prisma);
      await prisma.tenants.update({
        where: { id: tenant },
        data: { currency: 'KES', country_code: 'KE' },
      });
      const refusal = { details: { reason: 'CURRENCY_MIXED' } };
      await expect(
        offers.createDraft(maker, offerOf(tenant, mixed) as never),
      ).rejects.toMatchObject(refusal);
      // A feature that is not published yet has no currency to disagree with.
      const draft = await offers.createDraft(
        maker,
        offerOf(tenant, { 'kes.labs': true, 'usd.later': true }) as never,
      );
      const early = await offers.createDraft(
        maker,
        offerOf(tenant, { 'usd.later': true }) as never,
      );
      const approved = await offers.approve(checker, early.id);
      await publishFeature('usd.later', '500', 'USD');
      await expect(offers.approve(checker, draft.id)).rejects.toMatchObject(
        refusal,
      );
      await expect(
        prisma.commercial_offers.updateMany({
          where: { id: draft.id },
          data: { state: 'approved', approved_by: checker },
        }),
      ).rejects.toThrow(/CURRENCY_MIXED/);
      const presented = {
        offer_id: approved.id,
        offer_version: approved.version,
        terms_digest: offerTermsDigest(approved),
      };
      await expect(
        prisma.$transaction((tx) =>
          requireOfferAsTerms(tx, tenant, presented, new Date()),
        ),
      ).rejects.toMatchObject({ details: { reason: 'mixed_currency' } });
      await expect(
        new ActivationOffersService(prisma).listForActivation(tenant),
      ).resolves.toMatchObject({ items: [] });
    });

    it('keeps the payment and holds the terms when the contract would mix currencies', async () => {
      // J111: approved in KES, then a second switch is published in USD while
      // the payment is still pending.
      const school = await contracted(checker, checker, {
        'kes.labs': true,
        'late.school': true,
      });
      await publishFeature('late.school', '300', 'USD');
      expect(await paid(school.tenant, school.effect)).toBe('held');
      expect(await paid(school.tenant, school.effect)).toBe('held');
      const [terms] = await rows<Record<string, unknown>>(Prisma.sql`
        SELECT state, activated_at, held_reason, paid_evidence_at, evidence_ref
        FROM public.tenant_subscription_terms WHERE tenant_id = ${school.tenant}::uuid`);
      expect(terms).toMatchObject({
        state: 'pending_evidence',
        activated_at: null,
        held_reason: 'CURRENCY_MIXED',
        evidence_ref: 'RECEIPT-1',
      });
      expect(terms.paid_evidence_at).toBeInstanceOf(Date);
      expect(
        await prisma.tenant_subscription.count({
          where: { tenant_id: school.tenant },
        }),
      ).toBe(0);
      expect(
        await prisma.audit_logs.count({
          where: {
            tenant_id: school.tenant,
            action: 'SAAS_ACTIVATE_HELD',
          },
        }),
      ).toBe(1);
      expect(await instances(school.tenant)).toBe(0);
      // A later refusal never discards a payment already seen.
      expect(
        await new SubscriptionActivationService(prisma, {
          verify: () => Promise.resolve('indeterminate'),
          expectedMerchantRef: () => 'MERCHANT',
        }).reconcileCallback({
          merchant_ref: 'MERCHANT',
          tenant_id: school.tenant,
          effect_id: school.effect,
          outcome: 'refused',
        }),
      ).toBe('ignored');
    });

    it.each([
      ['KES', 'KE', '150050', '1500.50'],
      ['TND', 'TN', '2250765', '2250.765'],
    ])(
      'takes a %s feature to a plan, an offer and an active contract through product routes',
      async (code, country, minor, amount) => {
        const key = `journey.${code.toLowerCase()}`;
        const before = await prisma.access_grants.findFirstOrThrow({
          where: { principal_id: checker, tenant_id: null },
        });
        onTestDone.push(async () => {
          await prisma.user_roles.deleteMany({
            where: { user_id: { in: [maker, checker] } },
          });
          await prisma.access_grants.updateMany({
            where: { principal_id: checker, tenant_id: null },
            data: { operations: before.operations },
          });
        });
        for (const id of [maker, checker]) {
          await prisma.user_roles.deleteMany({ where: { user_id: id } });
          await prisma.user_roles.create({
            data: { user_id: id, role: 'platform_admin' },
          });
        }
        await prisma.access_grants.updateMany({
          where: { principal_id: checker, tenant_id: null },
          data: {
            operations: [
              'saas.catalog.manage',
              'saas.catalog.approve',
              'saas.activate',
            ],
          },
        });
        const tenant = await seedTenant(prisma);
        await prisma.tenants.update({
          where: { id: tenant },
          data: { currency: code, country_code: country, status: 'active' },
        });
        const keyed = (path: string, body: object & { intent_id: string }) =>
          http().post(path).set('Idempotency-Key', body.intent_id).send(body);

        await publishFeature(key, minor, code);
        as(maker);
        const plan = await keyed('/platform/plan-entitlements', {
          plan_tier: 'screens',
          feature_key: key,
          is_enabled: true,
          effective_at: after(6 * DAY),
          reason: 'Journey',
          intent_id: randomUUID(),
        }).expect(201);
        const offer = await keyed('/platform/commercial-offers', {
          ...offerOf(tenant, { [key]: true }),
          country_code: country,
          currency: code,
          billing_period: 'year',
          price_amount: amount,
        }).expect(201);
        as(checker);
        await keyed(
          `/platform/plan-entitlements/${plan.body.id as string}/publish`,
          { intent_id: randomUUID() },
        ).expect(201);
        await keyed(
          `/platform/commercial-offers/${offer.body.id as string}/approve`,
          { intent_id: randomUUID() },
        ).expect(201);
        const choices = await http()
          .get(`/platform/tenants/${tenant}/activation-offers`)
          .expect(200);
        const choice = (
          choices.body.items as {
            id: string;
            version: number;
            terms_digest: string;
          }[]
        ).find((item) => item.id === offer.body.id)!;
        const pending = await keyed(
          `/platform/tenants/${tenant}/subscriptions`,
          {
            offer_id: choice.id,
            offer_version: choice.version,
            terms_digest: choice.terms_digest,
            evidence_ref: `RECEIPT-${code}`,
            intent_id: randomUUID(),
          },
        ).expect(201);
        expect(pending.body.state).toBe('pending_evidence');
        await expect(
          paid(tenant, pending.body.effect_id as string),
        ).resolves.toBe('activated');
        const stored = await rows<{
          state: string;
          currency: string;
          price: string;
        }>(
          Prisma.sql`SELECT t.state, o.currency, o.price_amount::text AS price
            FROM public.tenant_subscription_terms t
            JOIN public.commercial_offers o ON o.id = t.offer_id
            WHERE t.tenant_id = ${tenant}::uuid`,
        );
        expect(stored).toEqual([
          {
            state: 'active',
            currency: code,
            price: expect.stringContaining(amount),
          },
        ]);
        expect(
          await prisma.tenant_subscription.count({
            where: { tenant_id: tenant },
          }),
        ).toBe(1);
      },
    );

    it('refuses a price its currency cannot carry', async () => {
      as(maker);
      await post({
        ...feature(),
        key: 'ugx.half',
        price_minor: '10.50',
        currency: 'UGX',
      }).expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));
    });

    it('frees the request of a refusal that wrote nothing, and refuses a replay once the price is gone', async () => {
      const keyed = (path: string, body: { intent_id: string }) =>
        http().post(path).set('Idempotency-Key', body.intent_id).send(body);
      const priced = (value: number | null) =>
        prisma.$executeRaw(
          Prisma.sql`UPDATE public.plan_feature_catalog SET price_minor = ${value}::bigint WHERE key = 'kes.labs'`,
        );
      const url = '/platform/plan-entitlements';
      const body = {
        feature_key: 'kes.labs',
        plan_tier: 'screens',
        is_enabled: true,
        effective_at: after(3 * DAY),
        reason: 'Labs for this tier',
        intent_id: randomUUID(),
      };
      as(maker);
      await priced(null);
      await keyed(url, body).expect(409);
      await priced(150050);
      const drafted = await keyed(url, body).expect(201);
      expect((await keyed(url, body).expect(201)).body).toEqual(drafted.body);
      await priced(null);
      await keyed(url, body).expect(409);
      as(checker);
      const path = `${url}/${drafted.body.id as string}/publish`;
      const approval = { intent_id: randomUUID() };
      await keyed(path, approval).expect(409);
      await priced(150050);
      const published = await keyed(path, approval).expect(201);
      expect((await keyed(path, approval).expect(201)).body).toEqual(
        published.body,
      );
      await priced(null);
      await keyed(path, approval).expect(409);
      await priced(150050);
    });

    it('frees a feature request the authority refused inside the transaction', async () => {
      const service = app.get(FeatureCatalogueService);
      const sources = app.get(AuthoritySourceResolver);
      const spy = jest
        .spyOn(sources, 'decide')
        .mockResolvedValue({ granted: false, reason: 'NOT_ON_ROSTER' });
      await expect(
        service.draft(maker, { ...feature(), key: 'freed' } as never),
      ).rejects.toMatchObject({ provenNoEffect: true });
      spy.mockRestore();
    });

    const keyedPost = (path: string, body: { intent_id: string }) =>
      http().post(path).set('Idempotency-Key', body.intent_id).send(body);
    const tier = (status: string) =>
      prisma.plan_definitions.updateMany({
        where: { tier: 'screens' },
        data: { status },
      });

    it('frees the key of a database rule refusal that was rolled back', async () => {
      await publishFeature('tier.wait', '1000', 'KES');
      const url = '/platform/plan-entitlements';
      const body = {
        feature_key: 'tier.wait',
        plan_tier: 'screens',
        is_enabled: true,
        effective_at: after(4 * DAY),
        reason: 'Waits for the tier',
        intent_id: randomUUID(),
      };
      as(maker);
      await tier('inactive');
      await keyedPost(url, body).expect(409);
      await tier('active');
      const drafted = await keyedPost(url, body).expect(201);
      as(checker);
      const path = `${url}/${drafted.body.id as string}/publish`;
      const approval = { intent_id: randomUUID() };
      await tier('inactive');
      await keyedPost(path, approval).expect(409);
      await tier('active');
      await keyedPost(path, approval).expect(201);

      // A retirement asked before the first publication writes nothing either.
      const catalogue = '/platform/feature-catalogue';
      const retire = {
        action: 'RETIRE',
        key: 'wait.publish',
        reason: 'Withdrawn',
        intent_id: randomUUID(),
      };
      as(maker);
      await keyedPost(catalogue, retire).expect(409);
      await publishFeature('wait.publish', '100', 'KES');
      as(maker);
      await keyedPost(catalogue, retire).expect(201);
    });

    it('refuses a proof that ended during the wait, with no row and a free key', async () => {
      as(maker);
      const body = { ...feature(), key: 'proof.lapses' };
      proof = 'lapses';
      await keyedPost('/platform/feature-catalogue', body).expect(403);
      proof = 'fresh';
      expect(
        await rows(Prisma.sql`SELECT 1 FROM public.plan_feature_versions
          WHERE feature_key = 'proof.lapses'`),
      ).toEqual([]);
      await keyedPost('/platform/feature-catalogue', body).expect(201);
    });

    it('keeps the key of an outcome it cannot know', async () => {
      as(maker);
      const body = { ...feature(), key: 'unknown.outcome' };
      // The commit's answer is lost after the work ran.
      const holder = prisma as unknown as Record<string, unknown>;
      const real = prisma.$transaction.bind(prisma) as (
        work: unknown,
      ) => Promise<unknown>;
      holder.$transaction = async (work: unknown) => {
        const done = await real(work);
        // Only the writing transaction, which answers the feature's row.
        if ((done as { drafted_by?: string } | undefined)?.drafted_by)
          throw new Error('Connection terminated unexpectedly');
        return done;
      };
      await keyedPost('/platform/feature-catalogue', body).expect(500);
      holder.$transaction = real;
      const refused = await keyedPost('/platform/feature-catalogue', body);
      expect(refused.status).toBe(409);
      expect(JSON.stringify(refused.body)).toContain(
        'did not record an outcome',
      );
    });

    it('refuses the same intent with other content on each writing route, with and without the header', async () => {
      const both = async (path: string, body: { intent_id: string }) => {
        const keyed = await keyedPost(path, body);
        const plain = await http().post(path).send(body);
        for (const res of [keyed, plain])
          expect([400, 409, 422]).toContain(res.status);
      };
      const catalogue = '/platform/feature-catalogue';
      const first = { ...feature(), key: 'intent.one' };
      as(maker);
      const one = await keyedPost(catalogue, first).expect(201);
      const two = await keyedPost(catalogue, {
        ...feature(),
        key: 'intent.two',
      }).expect(201);
      await both(catalogue, { ...first, reason: 'Other words' } as never);
      as(checker);
      const publication = { intent_id: randomUUID() };
      const publications = (id: unknown) =>
        `${catalogue}/${id as string}/publications`;
      await keyedPost(publications(one.body.id), publication).expect(201);
      await both(publications(two.body.id), publication);

      const plans = '/platform/plan-entitlements';
      const draftOf = (key: string) => ({
        feature_key: key,
        plan_tier: 'screens',
        is_enabled: true,
        effective_at: after(7 * DAY),
        reason: 'Intent',
        intent_id: randomUUID(),
      });
      await publishFeature('intent.three', '100', 'KES');
      await publishFeature('intent.four', '100', 'KES');
      as(maker);
      const planBody = draftOf('intent.three');
      const three = await keyedPost(plans, planBody).expect(201);
      const four = await keyedPost(plans, draftOf('intent.four')).expect(201);
      await both(plans, { ...planBody, reason: 'Other words' } as never);
      as(checker);
      const approval = { intent_id: randomUUID() };
      const publishPlan = (id: unknown) => `${plans}/${id as string}/publish`;
      await keyedPost(publishPlan(three.body.id), approval).expect(201);
      await both(publishPlan(four.body.id), approval);
    });

    it('refuses a plan write whose proof ended during the wait, with no row and a free key', async () => {
      await publishFeature('proof.plan', '100', 'KES');
      // Holds the outer client: any other reader is the writing transaction.
      const flag = globalThis as { mockPlanProofEnds?: object };
      const url = '/platform/plan-entitlements';
      const body = {
        feature_key: 'proof.plan',
        plan_tier: 'screens',
        is_enabled: true,
        effective_at: after(8 * DAY),
        reason: 'Proof',
        intent_id: randomUUID(),
      };
      const refusedThenDone = async (
        path: string,
        sent: { intent_id: string },
      ) => {
        flag.mockPlanProofEnds = prisma;
        await keyedPost(path, sent).expect(403);
        flag.mockPlanProofEnds = undefined;
        return keyedPost(path, sent).expect(201);
      };
      as(maker);
      const drafted = await refusedThenDone(url, body);
      as(checker);
      await refusedThenDone(`${url}/${drafted.body.id as string}/publish`, {
        intent_id: randomUUID(),
      });
    });

    it('frees the key of the currency and superseded refusals', async () => {
      await publishFeature('use.money', '100', 'KES');
      const api = templatesHttp();
      const made = await api
        .create({
          name: 'Uses it',
          status: 'active',
          features: { 'use.money': true },
          pricing: { base_monthly_minor: '100' },
        })
        .expect(201);
      const catalogue = '/platform/feature-catalogue';
      as(maker);
      const draft = await keyedPost(catalogue, {
        ...feature(),
        key: 'use.money',
        price_minor: '5',
        currency: 'USD',
      }).expect(201);
      as(checker);
      const path = `${catalogue}/${draft.body.id as string}/publications`;
      const publication = { intent_id: randomUUID() };
      await keyedPost(path, publication).expect(409);
      await templatesHttp()
        .update((made.body as { id: string }).id, { status: 'archived' })
        .expect(200);
      as(checker);
      await keyedPost(path, publication).expect(201);

      // A superseded draft never clears; its refusal is repeated, not stranded.
      const plans = '/platform/plan-entitlements';
      const body = (reason: string) => ({
        feature_key: 'use.money',
        plan_tier: 'screens',
        is_enabled: true,
        effective_at: after(9 * DAY),
        reason,
        intent_id: randomUUID(),
      });
      as(maker);
      const older = await keyedPost(plans, body('a')).expect(201);
      await keyedPost(plans, body('b')).expect(201);
      as(checker);
      const approval = { intent_id: randomUUID() };
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const res = await keyedPost(
          `${plans}/${older.body.id as string}/publish`,
          approval,
        ).expect(409);
        expect(JSON.stringify(res.body)).toContain('SUPERSEDED');
      }
    });

    it('stores template money only as integer minor units', async () => {
      const api = templatesHttp();
      for (const pricing of [
        { base_monthly: '10.50' },
        { base_monthly: 5 },
        { base_monthly_minor: '10.5' },
        { base_monthly_minor: 1050 },
        { base_monthly_minor: '100', base_annual_minor: '-1' },
      ])
        await api
          .create({ name: 'Bad money', currency: 'KES', pricing })
          .expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));
      await expect(
        prisma.$executeRaw(Prisma.sql`INSERT INTO public.plan_templates(name, pricing)
          VALUES ('Bad money', '{"base_monthly": 10.5}'::jsonb)`),
      ).rejects.toThrow(/SAAS\.TEMPLATE\.MINOR_UNITS/);
      expect(
        await prisma.plan_templates.count({ where: { name: 'Bad money' } }),
      ).toBe(0);
    });

    it('lists every true switch of the accepted offer, the old ones too, page by page', async () => {
      const many = Object.fromEntries(
        Array.from({ length: 130 }, (_, n) => [
          `switch.${String(n).padStart(3, '0')}`,
          true,
        ]),
      );
      const { owner, tenant } = await contracted(undefined, checker, {
        ...many,
        'Old switch (2019)': true,
        off: false,
      });
      as(owner, tenant);
      const read = async (after?: string) =>
        (
          await http()
            .get('/owner/billing/contract')
            .query(after ? { features_after: after } : {})
            .expect(200)
        ).body.contract as { features: string[]; features_next: string | null };
      const first = await read();
      expect(first.features).toHaveLength(100);
      const second = await read(first.features_next!);
      expect(second.features_next).toBeNull();
      expect([...first.features, ...second.features].sort()).toEqual(
        ['Old switch (2019)', ...Object.keys(many)].sort(),
      );
    });

    it('retires with a reason by two operators', async () => {
      as(maker);
      const pending = await http()
        .post('/platform/plan-entitlements')
        .send({
          feature_key: 'catalogue.library',
          plan_tier: 'screens',
          is_enabled: true,
          intent_id: randomUUID(),
          effective_at: after(2 * DAY),
          reason: 'Pending change',
        })
        .expect(201);
      const tryPublish = () =>
        http()
          .post(
            `/platform/plan-entitlements/${pending.body.id as string}/publish`,
          )
          .send({ intent_id: randomUUID() });
      as(checker);
      await prisma.$executeRaw(
        Prisma.sql`UPDATE public.plan_feature_catalog SET price_minor = NULL WHERE key = 'catalogue.library'`,
      );
      expect(JSON.stringify((await tryPublish().expect(409)).body)).toContain(
        'Library',
      );
      await prisma.$executeRaw(
        Prisma.sql`UPDATE public.plan_feature_catalog SET price_minor = 0 WHERE key = 'catalogue.library'`,
      );
      as(maker);
      const { body } = await post({
        action: 'RETIRE',
        key: 'catalogue.library',
        reason: 'No longer sold',
        intent_id: randomUUID(),
      }).expect(201);
      expect(body).toMatchObject({ version: 2, name: 'Library' });
      expect(await offered()).toContain('catalogue.library');
      as(checker);
      await publish(body.id as string).expect(201);
      expect(JSON.stringify((await tryPublish().expect(409)).body)).toContain(
        'Library',
      );
      expect(await offered()).not.toContain('catalogue.library');
    });

    it('lets no one write the catalogue beside the functions', async () => {
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRawUnsafe('SET LOCAL ROLE service_role');
          await tx.$executeRawUnsafe(
            "UPDATE public.plan_feature_catalog SET is_active = true WHERE key = 'catalogue.library'",
          );
        }),
      ).rejects.toThrow(/permission denied/);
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
      expect(none.body).toEqual({
        contract: null,
        pagination: 'LIVE_KEYSET',
      });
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
  });
});
