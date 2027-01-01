/**
 * feature 36 J135 (feature 36 J135) on a real database: a published operation map
 * stops the mapped request. The real operation-map routes publish it; the real
 * subscription guard, lifecycle boundary, release catalogue and
 * SchoolCapabilityGuard then decide a real mapped route (academic year create)
 * for an administrator who holds only a stored grant. Offers, activation and
 * trials go through their real routes. Faked: who is signed in, the second
 * factor and step-up proofs, the installed operator roster file, and the clock
 * where a period or trial is moved into the past. The operator grants are
 * written by the bootstrap ceremony and the platform grant issue, the plans by
 * the plan writer. The school administrator's grant and the subscription rows
 * are seeded, as is a `platform_admin` role label for the two operators (the
 * offer and trial routes sit behind RolesGuard).
 */
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AcademicYearsService } from '../academic/academic-years.service';
import { AcademicYearCreateController } from '../academic-versions/academic-year-create.controller';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { RoleGrantsService } from '../auth/role-grants/role-grants.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { GLOBAL_ROUTE_PREFIX } from '../release-catalogue/release-catalogue-binding.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  seedSchool,
  seedTenant,
  startChainDb,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { AcademicCalendarYearChoicesController } from '../academic-versions/academic-calendar-year-choices.controller';
import { AcademicChoicesService } from '../academic-versions/academic-choices.service';
import { CacheService } from '../cache/cache.service';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { FinanceExportsService } from '../finance-adjustments/finance-exports.service';
import { FinanceLedgerReportsController } from '../finance-adjustments/finance-ledger-reports.controller';
import { FinanceReportsService } from '../finance-adjustments/finance-reports.service';
import { PlanCatalogueAuthority } from '../platform/plan-catalogue-authority';
import {
  rosteredAuthority,
  rosteredGrants,
} from '../platform/plan-catalogue-authority.spec-helper';
import { upsertPlatformPlanAggregate } from '../platform/platform-plan-catalog-write.helper';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { ActivationOffersService } from './activation-offers.service';
import {
  COLLECTION_EVIDENCE,
  UnconfiguredCollectionEvidence,
} from './collection-evidence.port';
import { CommercialOfferController } from './commercial-offer.controller';
import { CommercialOfferService } from './commercial-offer.service';
import { SubscriptionActivationService } from './subscription-activation.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';
import { TenantSubscriptionTermsController } from './tenant-subscription-terms.controller';
import { TenantTrialService } from './tenant-trial.service';
import { MAPPABLE_OPERATIONS } from '../platform/entitlement-operation-map-choices.helper';
import { EntitlementOperationMapController } from '../platform/entitlement-operation-map.controller';
import { EntitlementOperationMapService } from '../platform/entitlement-operation-map.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { LifecycleBoundaryGuard } from './lifecycle-boundary.guard';
import { READ_ONLY_SCHOOL_MESSAGE } from '../common/guards/subscription-read-only.helper';
import { offerTermsDigest } from './commercial-offer-terms.helper';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionElevation: (_db: unknown, _sub: string, session: string | null) =>
    Promise.resolve(session ? { factorId: 'factor' } : null),
  loadSessionAssurance: () =>
    Promise.resolve({
      elevation: {
        factorId: 'factor',
        elevatedAtMs: Date.now(),
        principalEpoch: 0,
      },
      hasVerifiedFactor: true,
    }),
}));

jest.mock('../auth/web-credentials/purpose-elevation.helper', () => ({
  requirePurposeElevation: () => Promise.resolve(),
}));

type Caller = {
  sub: string;
  tenant_id: string | null;
  sessionId: string;
  actorSub?: string;
};

const OPERATION = 'academic.year.create';
const YEARS = '/api/v1/academic/calendar-years';
const MAPS = '/api/v1/platform/entitlement-operation-maps';
const FEATURE = 'plan.calendar';
const OTHER_FEATURE = 'plan.other';
const REFUSAL = "Your school's plan does not include this feature.";
const DAY = 86_400_000;

interface School {
  tenantId: string;
  schoolId: string;
  admin: string;
}

describe('feature 36 J135 a published operation map stops the mapped request', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let caller: Caller;
  let maker: string;
  let checker: string;
  let basic: School;
  let plus: School;
  let planless: School;

  const http = () => request(app.getHttpServer());
  const as = (sub: string, tenantId: string | null) => {
    caller = { sub, tenant_id: tenantId, sessionId: 'session' };
  };

  async function person(tenantId: string | null) {
    const id = randomUUID();
    await prisma.$executeRaw(
      Prisma.sql`INSERT INTO auth.users (id) VALUES (${id}::uuid)`,
    );
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.profiles (id, tenant_id, email, full_name, status)
      VALUES (${id}::uuid, ${tenantId}::uuid, ${`${id}@example.test`}, 'Test Person', 'active')
      ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, status = 'active'`);
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.users (id, email, first_name, last_name)
      VALUES (${id}::uuid, ${`${id}@example.test`}, 'Test', 'Person')
      ON CONFLICT (id) DO NOTHING`);
    return id;
  }

  async function administrate(
    principal: string,
    tenantId: string,
    schoolId: string,
  ) {
    await prisma.access_grants.create({
      data: {
        scope_kind: 'SCHOOL',
        tenant_id: tenantId,
        organization_id: schoolId,
        principal_id: principal,
        operations: [...ROLE_CAPABILITIES.school_administrator],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - DAY),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'x'.repeat(40),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
  }

  async function school(tier: string | null): Promise<School> {
    const tenantId = await seedTenant(prisma);
    const { schoolId } = await seedSchool(prisma, tenantId);
    const admin = await person(tenantId);
    await administrate(admin, tenantId, schoolId);
    const plan = tier
      ? await prisma.plan_catalog.findUniqueOrThrow({ where: { name: tier } })
      : null;
    await prisma.tenant_subscription.create({
      data: {
        tenant_id: tenantId,
        plan_id: plan?.id ?? null,
        status: 'active',
        current_period_start: new Date(Date.now() - 10 * DAY),
        current_period_end: new Date(Date.now() + 20 * DAY),
      },
    });
    return { tenantId, schoolId, admin };
  }

  async function plan(tier: string, feature: string) {
    // The product's plan writer: the catalogue is named by tier, not by name.
    await upsertPlatformPlanAggregate(prisma as never, {
      name: `The ${tier} plan`,
      tier,
    });
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.plan_entitlements (plan_tier, feature_key, is_enabled)
      VALUES (${tier}, ${feature}, true)`);
  }

  const period = (s: School, start: Date, end: Date) =>
    prisma.tenant_subscription.update({
      where: { tenant_id: s.tenantId },
      data: { current_period_start: start, current_period_end: end },
    });
  const nextPeriod = (s: School) =>
    period(s, new Date(), new Date(Date.now() + 30 * DAY));

  let yearNo = 2030;
  const createYear = (s: School, extra: Partial<Caller> = {}) => {
    as(s.admin, s.tenantId);
    Object.assign(caller, extra);
    const year = yearNo++;
    return http()
      .post(YEARS)
      .send({
        intent_id: randomUUID(),
        name: `Year ${year}`,
        start_date: `${year}-01-01`,
        end_date: `${year}-12-31`,
      });
  };
  const years = (s: School) =>
    prisma.academic_years.count({ where: { tenant_id: s.tenantId } });

  async function publishMap(
    entries: { entitlement_key: string; operation_id: string }[],
  ) {
    as(maker, null);
    const made = await http()
      .post(MAPS)
      .send({ intent_id: randomUUID(), reason: 'Plan features', entries })
      .expect(201);
    const version = (made.body as { map_version: number }).map_version;
    as(checker, null);
    await http()
      .post(`${MAPS}/${version}/publish`)
      .send({ intent_id: randomUUID() })
      .expect(201);
  }
  const mapped = (key = FEATURE) => ({
    entitlement_key: key,
    operation_id: OPERATION,
  });

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    for (const key of [FEATURE, OTHER_FEATURE]) {
      await prisma.plan_feature_catalog.create({
        data: { key, name: key, is_active: true },
      });
    }
    await plan('basic', OTHER_FEATURE);
    await plan('plus', FEATURE);
    maker = await person(null);
    checker = await person(null);
    const first = await bootstrapFirstPlatformOperator(prisma, {
      principalId: maker,
      reason: 'First operator',
    });
    expect(first).toMatchObject({ ok: true });
    await new RoleGrantsService(prisma).issuePlatform(
      { principalId: maker, impersonated: false, aal2: true },
      { principal_id: checker, intent_id: randomUUID() },
    );
    // Role-label setup for the operators only: the offer and trial routes sit
    // behind RolesGuard, which reads labels (waits for staff admission).
    for (const id of [maker, checker]) {
      await prisma.$executeRaw(Prisma.sql`
        INSERT INTO public.user_roles (user_id, role) VALUES (${id}::uuid, 'platform_admin')`);
    }
    basic = await school('basic');
    plus = await school('plus');
    planless = await school(null);

    const module = await Test.createTestingModule({
      controllers: [
        AcademicYearCreateController,
        AcademicCalendarYearChoicesController,
        FinanceLedgerReportsController,
        EntitlementOperationMapController,
        CommercialOfferController,
        TenantSubscriptionTermsController,
      ],
      providers: [
        AcademicYearsService,
        EntitlementOperationMapService,
        AcademicChoicesService,
        FinanceExportsService,
        FinanceReportsService,
        {
          provide: PlanCatalogueAuthority,
          useFactory: () =>
            rosteredAuthority(
              () => prisma,
              () => [maker, checker],
            ),
        },
        {
          provide: RoleGrantTenancyLifecycleGrants,
          useValue: rosteredGrants(
            () => prisma,
            () => [maker, checker],
          ),
        },
        {
          provide: TENANCY_LIFECYCLE_GRANTS,
          useExisting: RoleGrantTenancyLifecycleGrants,
        },
        // The step-up is the identity provider's proof.
        {
          provide: TENANCY_LIFECYCLE_STEP_UP,
          useValue: { hasFreshElevation: () => Promise.resolve(true) },
        },
        {
          provide: COLLECTION_EVIDENCE,
          useClass: UnconfiguredCollectionEvidence,
        },
        TenancyLifecycleAuthority,
        CommercialOfferService,
        SubscriptionActivationService,
        TenantTrialService,
        ActivationOffersService,
        SubscriptionCacheService,
        {
          provide: CacheService,
          useValue: { isAvailable: () => false, del: () => Promise.resolve() },
        },
        { provide: APP_GUARD, useClass: SubscriptionGuard },
        { provide: PrismaService, useValue: prisma },
        {
          provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
          useValue: RELEASE_CATALOGUE_ENTRIES,
        },
        { provide: ReleaseCatalogueAdmissionService, useValue: {} },
        ReleaseCatalogueGateService,
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
        { provide: APP_GUARD, useClass: LifecycleBoundaryGuard },
      ],
    })
      // Only the session: the identity provider cannot be called from a test.
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: Caller }>().user = {
            ...caller,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    // Global guards run before SupabaseGuard, so the session is attached here.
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
    app.setGlobalPrefix(GLOBAL_ROUTE_PREFIX);
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  it('admits every school while no map is published', async () => {
    for (const s of [basic, plus, planless]) {
      await createYear(s).expect(201);
    }
  });

  it('refuses a map that names a protected operation', async () => {
    as(maker, null);
    for (const operation_id of [
      'finance.export.generate',
      'finance.provider.initiate',
      'access.role_grant.revoke',
    ]) {
      await http()
        .post(MAPS)
        .send({
          intent_id: randomUUID(),
          reason: 'Plan features',
          entries: [{ entitlement_key: FEATURE, operation_id }],
        })
        .expect(409);
    }
  });

  it('keeps a running period, then refuses the plan without the feature', async () => {
    await publishMap([mapped()]);
    // Both periods began before publication.
    await createYear(basic).expect(201);
    await createYear(plus).expect(201);

    await nextPeriod(basic);
    await nextPeriod(plus);
    const before = await years(basic);
    const refused = await createYear(basic).expect(403);
    expect(refused.body).toMatchObject({ message: REFUSAL });
    expect(await years(basic)).toBe(before);
    await createYear(plus).expect(201);
  });

  it('treats a period that ended after publication as the next period', async () => {
    await period(basic, new Date(Date.now() - 40 * DAY), new Date());
    await createYear(basic).expect(403);
    await nextPeriod(basic);
  });

  it('refuses a school with no resolvable plan in its next period', async () => {
    await createYear(planless).expect(201);
    await nextPeriod(planless);
    await createYear(planless).expect(403);
  });

  it('still refuses a person with no grant, another school and support', async () => {
    const outsider = await person(plus.tenantId);
    await createYear({ ...plus, admin: outsider }).expect(403);
    // Another tenant's administrator holds nothing in this one.
    await createYear({ ...plus, admin: basic.admin }).expect(403);
    await createYear(plus, { actorSub: maker }).expect(403);
  });

  it('admits a plan that holds any one of the mapped features', async () => {
    await publishMap([mapped(), mapped(OTHER_FEATURE)]);
    await nextPeriod(basic);
    await createYear(basic).expect(201);
  });

  it('keeps the earlier map for a period that began under it', async () => {
    await publishMap([mapped()]);
    // The period began under the any-of-two map: not refused until the next.
    await createYear(basic).expect(201);
    await nextPeriod(basic);
    await createYear(basic).expect(403);
  });

  it('releases an operation that a later version no longer names', async () => {
    await publishMap([
      { entitlement_key: FEATURE, operation_id: 'academic.cohort.publish' },
    ]);
    await createYear(basic).expect(201);
  });

  it('stops the operations an entitlement suspension recorded', async () => {
    const subscription = await prisma.tenant_subscription.findUniqueOrThrow({
      where: { tenant_id: plus.tenantId },
      select: { id: true },
    });
    await prisma.entitlement_suspensions.create({
      data: {
        tenant_id: plus.tenantId,
        subscription_id: subscription.id,
        state: 'in_force',
        entitlement_keys: [FEATURE],
        mapped_operations: [OPERATION],
        map_version: 1,
        effective_at: new Date(Date.now() - DAY),
        reason: 'Unpaid',
        suspended_by: maker,
      },
    });
    const refused = await createYear(plus).expect(403);
    expect(refused.body).toMatchObject({
      code: 'ENTITLEMENT.OPERATION.SUSPENDED',
    });
    await createYear(basic).expect(201);
  });

  // CTO default 1 of 2026-12-31, over the same chain.
  const offerBody = async (s: School, planCode: string, extra = {}) => {
    const tenant = await prisma.tenants.findUniqueOrThrow({
      where: { id: s.tenantId },
      select: { country_code: true, currency: true },
    });
    return {
      offer_key: `offer-${randomUUID().slice(0, 8)}`,
      plan_code: planCode,
      eligible_tenant_id: s.tenantId,
      country_code: tenant.country_code,
      currency: tenant.currency,
      price_amount: '0',
      billing_period: 'year',
      tax_code: 'NONE',
      tax_rate: '0',
      entitlements: {},
      terms_ref: 'written-terms-1',
      valid_from: new Date(Date.now() - DAY).toISOString(),
      valid_to: new Date(Date.now() + 30 * DAY).toISOString(),
      entitlement_ends_at: new Date(Date.now() + 365 * DAY).toISOString(),
      intent_id: randomUUID(),
      ...extra,
    };
  };

  /** Draft and approve an offer, then return what presents it as terms. */
  async function approvedOffer(s: School, planCode: string, extra = {}) {
    as(maker, null);
    const made = await http()
      .post('/api/v1/platform/commercial-offers')
      .send(await offerBody(s, planCode, extra))
      .expect(201);
    const offer = made.body as { id: string; version: number };
    as(checker, null);
    await http()
      .post(`/api/v1/platform/commercial-offers/${offer.id}/approve`)
      .send({ intent_id: randomUUID() })
      .expect(201);
    const row = await prisma.commercial_offers.findUniqueOrThrow({
      where: { id: offer.id, eligible_tenant_id: s.tenantId },
    });
    return {
      offer_id: offer.id,
      offer_version: offer.version,
      terms_digest: offerTermsDigest(row),
      intent_id: randomUUID(),
    };
  }

  const present = async (s: School, route: string, body: object) => {
    as(maker, null);
    return http()
      .post(`/api/v1/platform/tenants/${s.tenantId}/${route}`)
      .send(body);
  };
  const planOf = async (s: School) =>
    (
      await prisma.tenant_subscription.findUniqueOrThrow({
        where: { tenant_id: s.tenantId },
        select: { plan_catalog: { select: { name: true } } },
      })
    ).plan_catalog?.name ?? null;

  it('writes the accepted offer plan in the activation itself', async () => {
    await publishMap([mapped()]);
    const bought = await school(null);
    await nextPeriod(bought);
    await createYear(bought).expect(403);
    const terms = await approvedOffer(bought, 'plus');
    const done = await present(bought, 'subscriptions', terms);
    expect(done.status).toBe(201);
    expect(await planOf(bought)).toBe('plus');
    await createYear(bought).expect(201);
  });

  it('refuses an offer naming no published plan, and activates nothing', async () => {
    const unknown = await school('plus');
    as(maker, null);
    const drafted = await http()
      .post('/api/v1/platform/commercial-offers')
      .send(await offerBody(unknown, 'price-list-v1'));
    expect(drafted.status).toBe(409);
    expect(
      await prisma.commercial_offers.count({
        where: { eligible_tenant_id: unknown.tenantId },
      }),
    ).toBe(0);

    // The named plan is withdrawn after approval: activation writes nothing.
    const terms = await approvedOffer(unknown, 'plus');
    const withdraw = (is_active: boolean) =>
      prisma.plan_catalog.update({
        where: { name: 'plus' },
        data: { is_active },
      });
    await withdraw(false);
    const refused = await present(unknown, 'subscriptions', terms);
    await withdraw(true);
    expect(refused.status).toBe(409);
    expect(await planOf(unknown)).toBe('plus');
    expect(
      await prisma.tenant_subscription_terms.count({
        where: { tenant_id: unknown.tenantId },
      }),
    ).toBe(0);
  });

  it('allows every mapped operation in a running free trial only', async () => {
    const trying = await school(null);
    await nextPeriod(trying);
    await createYear(trying).expect(403);
    const terms = await approvedOffer(trying, 'plus', {
      trial_days: 30,
      trial_conversion: 'none',
    });
    expect((await present(trying, 'trials', terms)).status).toBe(201);
    await createYear(trying).expect(201);
    await prisma.tenant_trials.update({
      where: { tenant_id: trying.tenantId },
      data: {
        starts_at: new Date(Date.now() - 2 * DAY),
        ends_at: new Date(Date.now() - 1000),
      },
    });
    await createYear(trying).expect(403);
  });

  it('allows a subscription still inside its trial date', async () => {
    const trying = await school(null);
    await nextPeriod(trying);
    const trial = (ends: number) =>
      prisma.tenant_subscription.update({
        where: { tenant_id: trying.tenantId },
        data: { status: 'trialing', trial_ends_at: new Date(ends) },
      });
    await trial(Date.now() + DAY);
    await createYear(trying).expect(201);
    await trial(Date.now() - 1000);
    const lapsed = await createYear(trying).expect(402);
    expect(lapsed.body).toMatchObject({ message: READ_ONLY_SCHOOL_MESSAGE });
  });

  it('walks a school from trial to read-only to paid', async () => {
    const s = await school(null);
    await prisma.tenant_subscription.update({
      where: { tenant_id: s.tenantId },
      data: { status: 'expired' },
    });
    const trialTerms = await approvedOffer(s, 'plus', {
      trial_days: 30,
      trial_conversion: 'none',
    });
    expect((await present(s, 'trials', trialTerms)).status).toBe(201);
    await createYear(s).expect(201);

    await prisma.tenant_trials.update({
      where: { tenant_id: s.tenantId },
      data: {
        starts_at: new Date(Date.now() - 31 * DAY),
        ends_at: new Date(Date.now() - 1000),
      },
    });
    const before = await years(s);
    const refused = await createYear(s).expect(402);
    expect(refused.body).toMatchObject({ message: READ_ONLY_SCHOOL_MESSAGE });
    expect(await years(s)).toBe(before);
    as(s.admin, s.tenantId);
    await http().get(YEARS).expect(200);
    const exported = await http()
      .post('/api/v1/finance/exports')
      .send({ intent_id: randomUUID(), report_kind: 'statement' });
    expect(exported.status).not.toBe(402);

    // No row at all is read the same way.
    const bare = await school(null);
    await prisma.tenant_subscription.delete({
      where: { tenant_id: bare.tenantId },
    });
    await createYear(bare).expect(402);
    as(bare.admin, bare.tenantId);
    await http().get(YEARS).expect(200);

    const terms = await approvedOffer(s, 'plus');
    expect((await present(s, 'subscriptions', terms)).status).toBe(201);
    await createYear(s).expect(201);
  });

  it('after the trial with no plan refuses the write and still reads', async () => {
    const lapsed = await school(null);
    await nextPeriod(lapsed);
    const before = await years(lapsed);
    await createYear(lapsed).expect(403);
    expect(await years(lapsed)).toBe(before);
    as(lapsed.admin, lapsed.tenantId);
    await http().get(YEARS).expect(200);
  });

  it('never refuses an export by the plan map', async () => {
    const lapsed = await school(null);
    await nextPeriod(lapsed);
    as(lapsed.admin, lapsed.tenantId);
    const answer = await http()
      .post('/api/v1/finance/exports')
      .send({ intent_id: randomUUID(), report_kind: 'statement' });
    expect(answer.body).not.toMatchObject({ message: REFUSAL });
    expect(
      await prisma.audit_logs.count({
        where: { tenant_id: lapsed.tenantId, resource_type: 'plan' },
      }),
    ).toBe(0);
  });

  it('never offers a read, sign-in, export, payment, cancel, safety or support operation', () => {
    const entries = new Map(
      RELEASE_CATALOGUE_ENTRIES.map((e) => [e.catalogue_operation_id, e]),
    );
    const offered = MAPPABLE_OPERATIONS.map((o) => o.value);
    expect(offered).toContain(OPERATION);
    for (const id of offered) {
      expect(entries.get(id)?.binding).not.toMatch(/^(GET|HEAD) /);
    }
    for (const id of [
      'finance.export.generate',
      'finance.settlement.record_manual',
      'finance.provider.initiate',
      'finance.dispute.open',
      'aid.appeal.submit',
      'identity.recovery_link.issue',
      'access.role_grant.revoke',
      'enrolment.existing_batch.cancel',
      'publication.grade.withdraw',
      'transport.handover_authority.issue',
      'boarding.diet_limit.declare',
      'facility.workorder.safety.record',
      'sync.retained_report.create',
    ]) {
      expect(offered).not.toContain(id);
    }
  });
});
