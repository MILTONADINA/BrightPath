import 'reflect-metadata';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../../prisma/prisma.service';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { CATALOGUE_OPERATION_KEY } from '../release/release-operation.decorator';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
  findBinding,
} from '../release/release-operation-catalogue';
import {
  GATED_ROUTE_INVENTORY,
  gatedRouteInventoryDrift,
} from '../release/release-route-inventory';
import {
  SaasLifecycleCollectionIntentsQueryDto,
  SaasLifecycleRenewalsDueQueryDto,
} from './dto/saas-lifecycle-read.dto';
import { SaasLifecycleReadService } from './saas-lifecycle-read.service';
import { SaasOperatorQueueController } from './saas-operator-queue.controller';

const NOW = new Date('2027-03-01T00:00:00Z');
const T1 = '22222222-2222-4222-8222-222222222222';
const T2 = '33333333-3333-4333-8333-333333333333';
const S1 = '11111111-1111-4111-8111-111111111111';
const S2 = '44444444-4444-4444-8444-444444444444';

function subRow(id: string, tenant: string, end: string) {
  return {
    id,
    tenant_id: tenant,
    status: 'active',
    version: 2,
    current_period_end: new Date(end),
    cancel_at_period_end: false,
    tenants: { name: `School ${tenant.slice(0, 2)}`, timezone: 'Africa/Accra' },
  };
}

function intentRow(
  n: number,
  status: string,
  currency: string,
  amount: string,
) {
  return {
    id: `0000000${n}-0000-4000-8000-000000000000`,
    subscription_id: S1,
    tenant_id: T1,
    term_id: `term-${n}`,
    amount: new Prisma.Decimal(amount),
    currency,
    method: 'manual',
    status,
    disputed: false,
    effect_id: `effect-${n}`,
    created_at: new Date(`2027-02-0${n}T00:00:00Z`),
    term: { term_no: n },
    subscription: { tenants: { name: 'School A' } },
  };
}

function fakePrisma(subs: unknown[], intents: unknown[]) {
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ now: NOW }]),
    tenant_subscription: { findMany: jest.fn(async () => subs) },
    subscription_terms: {
      groupBy: jest.fn(async ({ where }: { where: { status?: string } }) =>
        where.status === 'active'
          ? [{ subscription_id: S1, _max: { term_no: 2 } }]
          : [{ subscription_id: S1, _max: { term_no: 3 } }],
      ),
    },
    collection_intents: { findMany: jest.fn(async () => intents) },
  };
  return {
    prisma,
    svc: new SaasLifecycleReadService(prisma as unknown as PrismaService),
  };
}

/** US-93.4, FR-007, FR-012: operator queues for renewals and collection. */
describe('US-93.4 / FR-007 / FR-012 operator subscription queues', () => {
  it('US-93.4 renewals due derive the next term number and never invent one', async () => {
    const { svc } = fakePrisma(
      [
        subRow(S1, T1, '2027-02-28T00:00:00Z'),
        subRow(S2, T2, '2027-02-28T00:00:00Z'),
      ],
      [],
    );
    const page = await svc.renewalsDue({ limit: 25 });
    expect(page.next_cursor).toBeNull();
    expect(page.data[0]).toEqual({
      subscription_id: S1,
      tenant_id: T1,
      tenant_name: 'School 22',
      status: 'active',
      version: 2,
      timezone: 'Africa/Accra',
      current_term_no: 2,
      current_period_end: '2027-02-28T00:00:00.000Z',
      next_term_no: 4,
    });
    expect(page.data[1]).toMatchObject({
      current_term_no: null,
      next_term_no: 1,
    });
  });

  it('FR-007 the due filter uses database time, excludes cancel-scheduled and already-created renewals, and pages at most 100', async () => {
    const { svc, prisma } = fakePrisma([], []);
    await svc.renewalsDue({ limit: 500 });
    const args = (prisma.tenant_subscription.findMany as jest.Mock).mock
      .calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where).toMatchObject({
      status: 'active',
      current_period_end: { not: null, lte: NOW },
      subscription_terms: { none: { status: 'pending_collection' } },
    });
    expect(args.where.AND[0]).toEqual({
      OR: [{ cancel_at_period_end: false }, { cancel_at_period_end: null }],
    });
  });

  it('FR-007 term lookups carry the tenant predicate of the page', async () => {
    const { svc, prisma } = fakePrisma(
      [subRow(S1, T1, '2027-02-28T00:00:00Z')],
      [],
    );
    await svc.renewalsDue({});
    expect(
      Array.from((prisma.subscription_terms.groupBy as jest.Mock).mock.calls)
        .length,
    ).toBeGreaterThan(0);
    for (const [args] of (prisma.subscription_terms.groupBy as jest.Mock).mock
      .calls) {
      expect(args.where.tenant_id).toEqual({ in: [T1] });
      expect(args.where.subscription_id).toEqual({ in: [S1] });
    }
  });

  it('US-93.4 a full page returns a keyset cursor that the next request honours', async () => {
    const rows = [
      subRow(S1, T1, '2027-02-27T00:00:00Z'),
      subRow(S2, T2, '2027-02-28T00:00:00Z'),
    ];
    const { svc, prisma } = fakePrisma(rows, []);
    const page = await svc.renewalsDue({ limit: 1 });
    expect(page.data).toHaveLength(1);
    expect(page.next_cursor).toBe(`2027-02-27T00:00:00.000Z_${S1}`);
    await svc.renewalsDue({ limit: 1, after: page.next_cursor! });
    const second = (prisma.tenant_subscription.findMany as jest.Mock).mock
      .calls[1][0];
    expect(second.where.AND[1]).toEqual({
      OR: [
        { current_period_end: { gt: new Date('2027-02-27T00:00:00.000Z') } },
        {
          current_period_end: new Date('2027-02-27T00:00:00.000Z'),
          id: { gt: S1 },
        },
      ],
    });
  });

  it('FR-012 collection intents expose status, the indeterminate flag and effect id, one currency per row, never summed', async () => {
    const { svc } = fakePrisma(
      [],
      [
        intentRow(1, 'indeterminate', 'KES', '1500'),
        intentRow(2, 'pending', 'UGX', '55000.5'),
      ],
    );
    const page = await svc.collectionIntents({});
    expect(page.data).toEqual([
      expect.objectContaining({
        status: 'indeterminate',
        indeterminate: true,
        effect_id: 'effect-1',
        amount: '1500.000000',
        currency: 'KES',
        term_no: 1,
        tenant_name: 'School A',
        next_check_at: null,
      }),
      expect.objectContaining({
        status: 'pending',
        indeterminate: false,
        amount: '55000.500000',
        currency: 'UGX',
      }),
    ]);
    expect(page).not.toHaveProperty('total');
  });

  it('FR-012 the status filter and keyset cursor are applied', async () => {
    const { svc, prisma } = fakePrisma([], []);
    await svc.collectionIntents({
      status: 'indeterminate',
      after: `2027-02-01T00:00:00.000Z_${S1}`,
      limit: 10,
    });
    const args = (prisma.collection_intents.findMany as jest.Mock).mock
      .calls[0][0];
    expect(args.take).toBe(11);
    expect(args.where.status).toBe('indeterminate');
    expect(args.where.OR[1]).toEqual({
      created_at: new Date('2027-02-01T00:00:00.000Z'),
      id: { gt: S1 },
    });
  });

  it('FR-007 query DTOs reject an oversized page, a forged cursor and an unknown status', async () => {
    const bad = await validate(
      plainToInstance(SaasLifecycleRenewalsDueQueryDto, {
        limit: '101',
        after: "x' OR 1=1",
      }),
    );
    expect(bad.map((e) => e.property).sort()).toEqual(['after', 'limit']);
    const badStatus = await validate(
      plainToInstance(SaasLifecycleCollectionIntentsQueryDto, {
        status: 'refunded',
      }),
    );
    expect(badStatus.map((e) => e.property)).toEqual(['status']);
    const ok = await validate(
      plainToInstance(SaasLifecycleCollectionIntentsQueryDto, {
        limit: '100',
        after: `2027-02-01T00:00:00.000Z_${S1}`,
      }),
    );
    expect(ok).toEqual([]);
  });

  it('US-93.4 both queues are platform-operator reads bound to their own catalogue operations and inventoried', () => {
    const proto = SaasOperatorQueueController.prototype as unknown as Record<
      string,
      object
    >;
    expect(Reflect.getMetadata(ROLES_KEY, SaasOperatorQueueController)).toEqual(
      ['platform_admin'],
    );
    const ops: Array<[string, string, string]> = [
      [
        'renewalsDue',
        'saas.subscription.renewals_due.list',
        '/platform/subscriptions/renewals-due',
      ],
      [
        'collectionIntents',
        'saas.collection_intent.list',
        '/platform/subscriptions/collection-intents',
      ],
    ];
    for (const [handler, op, path] of ops) {
      expect(Reflect.getMetadata(CATALOGUE_OPERATION_KEY, proto[handler])).toBe(
        op,
      );
      expect(findBinding(op)).toMatchObject({
        group: 'SAAS',
        method: 'GET',
        path,
      });
      expect(admitOperation(op, ACTIVE_RELEASE_PROFILE).admitted).toBe(false);
      expect(
        GATED_ROUTE_INVENTORY.find((r) => r.catalogue_operation_id === op),
      ).toMatchObject({ method: 'GET', path, kind: 'read' });
    }
    expect(gatedRouteInventoryDrift()).toEqual([]);
  });
});
