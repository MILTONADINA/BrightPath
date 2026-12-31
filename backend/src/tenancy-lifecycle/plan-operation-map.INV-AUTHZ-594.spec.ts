/**
 * INV-AUTHZ-594 (feature 36 J135) on a real database: a published operation map
 * stops the mapped request. The real operation-map routes publish it; the real
 * lifecycle boundary, release catalogue and SchoolCapabilityGuard then decide
 * a real mapped route (academic year create) for an administrator who holds
 * only a stored grant. Faked: who is signed in and the second-factor proof.
 * The operator grants are written by the product's writers (the bootstrap
 * ceremony, then the platform grant issue); their routes are not exercised.
 * The school administrator's grant, plan and subscription rows are seeded.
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
import { OperatorGrantPriceListAuthority } from '../platform-pricing/price-list-authority';
import { MAPPABLE_OPERATIONS } from '../platform/entitlement-operation-map-choices.helper';
import { EntitlementOperationMapController } from '../platform/entitlement-operation-map.controller';
import { EntitlementOperationMapService } from '../platform/entitlement-operation-map.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { LifecycleBoundaryGuard } from './lifecycle-boundary.guard';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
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

describe('INV-AUTHZ-594 a published operation map stops the mapped request', () => {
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
    await prisma.plan_definitions.create({ data: { name: tier, tier } });
    await prisma.plan_catalog.create({
      data: { name: tier, display_name: tier },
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
    basic = await school('basic');
    plus = await school('plus');
    planless = await school(null);

    const module = await Test.createTestingModule({
      controllers: [
        AcademicYearCreateController,
        EntitlementOperationMapController,
      ],
      providers: [
        AcademicYearsService,
        EntitlementOperationMapService,
        OperatorGrantPriceListAuthority,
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
