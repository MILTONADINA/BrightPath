import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  opacityWorld,
  ACTOR,
  TENANT,
  SCHOOL,
} from '../auth/school-existence-opacity.spec-helper';
import { liveOperatorReads } from '../auth/live-operator.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma } from '../common/testing/in-memory-where';
import { FinanceSubscriptionsController } from './finance-subscriptions.controller';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { FinancePdfService } from './finance-pdf.service';
import { FinancePlatformWritesController } from './finance-platform-writes.controller';
import { FinancePlatformWritesService } from './finance-platform-writes.service';

// feature-19 FR-034 through the real routes and the real RolesGuard; only the
// session is supplied. Admission here is by a role label (not a stored grant).
const PLAN = 'a0000000-0000-4000-8000-000000000001';

describe('feature-19 FR-034 subscription plan routes (HTTP)', () => {
  let app: INestApplication;
  const legacy = {
    findMany: jest.fn().mockResolvedValue([]),
    findUnique: jest.fn().mockResolvedValue({ id: PLAN, name: 'Old' }),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const planCatalog = {
    findMany: jest.fn().mockResolvedValue([
      {
        id: PLAN,
        name: 'starter',
        display_name: 'Starter',
        monthly_price_cents: 4999,
      },
    ]),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const world = opacityWorld('admin');
  const schoolProfile = world.profiles.findUnique;
  const operator = liveOperatorReads(ACTOR);
  const grants = operator.access_grants.findMany;
  // A school member, or (session without a tenant) a live platform operator.
  let session: { sub: string; tenant_id?: string };
  const db = {
    ...world,
    access_grants: {
      findMany: jest.fn((args: Parameters<typeof grants>[0]) =>
        session.tenant_id ? Promise.resolve([]) : grants(args),
      ),
    },
    platform_grant_revocations: operator.platform_grant_revocations,
    profiles: {
      findUnique: jest.fn((args: { where: { id: string } }) =>
        session.tenant_id
          ? schoolProfile(args)
          : operator.profiles.findUnique(args),
      ),
      findMany: operator.profiles.findMany,
    },
    subscription_plans: legacy,
    plan_catalog: planCatalog,
    plan_definitions: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { tier: 'starter', description: null, yearly_price: '500.00' },
        ]),
    },
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((run: (tx: unknown) => unknown) =>
    run(db),
  );

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        FinanceSubscriptionsController,
        FinancePlatformWritesController,
      ],
      providers: [
        { provide: PrismaService, useValue: db },
        { provide: FinanceSubscriptionsService, useValue: {} },
        { provide: FinancePdfService, useValue: {} },
        {
          provide: FinanceSubscriptionCatalogService,
          useValue: new FinanceSubscriptionCatalogService(asPrisma(db)),
        },
        {
          provide: FinancePlatformWritesService,
          useValue: new FinancePlatformWritesService(asPrisma(db)),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            ...session,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const as = (role: 'admin' | 'platform_admin') => {
    const global = role === 'platform_admin';
    session = global ? { sub: ACTOR } : { sub: ACTOR, tenant_id: TENANT };
    db.user_roles.findMany.mockResolvedValue([
      {
        role,
        tenant_id: global ? null : TENANT,
        organization_id: global ? null : SCHOOL,
      },
    ]);
  };

  it('lists the price-list plan and never reads the legacy table', async () => {
    as('admin');
    const response = await request(app.getHttpServer()).get(
      '/finance/subscription-plans',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: PLAN,
        name: 'Starter',
        code: 'starter',
        tier: 'starter',
        price_monthly: '49.99',
        price_annually: '500.00',
        currency: null,
      },
    ]);
    expect(legacy.findMany).not.toHaveBeenCalled();
  });

  it('refuses a plan delete from a platform administrator and writes nothing', async () => {
    as('platform_admin');
    const response = await request(app.getHttpServer()).delete(
      `/finance/subscription-plans/${PLAN}`,
    );
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('OPERATION.NOT_PERMITTED');
    // The handler's refusal, not the role gate's: the operator was admitted.
    expect(response.body.message).toBe(
      'Removing a subscription plan is not available',
    );
    expect(legacy.findUnique).not.toHaveBeenCalled();
    expect(legacy.deleteMany).not.toHaveBeenCalled();
    expect(planCatalog.update).not.toHaveBeenCalled();
    expect(planCatalog.delete).not.toHaveBeenCalled();
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });

  it('still refuses a school administrator at the role gate', async () => {
    as('admin');
    const response = await request(app.getHttpServer()).delete(
      `/finance/subscription-plans/${PLAN}`,
    );
    expect(response.status).toBe(403);
    expect(response.body.message).not.toBe(
      'Removing a subscription plan is not available',
    );
    expect(legacy.findUnique).not.toHaveBeenCalled();
  });
});
