import 'reflect-metadata';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { PrismaService } from '../../prisma/prisma.service';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { SKIP_SUBSCRIPTION_KEY } from '../../common/decorators/skip-subscription.decorator';
import { MINIMUM_RIGHTS_OPERATIONS } from '../../common/graph-workflow-account-release-recovery-policy-helper';
import { CATALOGUE_OPERATION_KEY } from '../release/release-operation.decorator';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
  findBinding,
} from '../release/release-operation-catalogue';
import { SaasLifecycleReadService } from './saas-lifecycle-read.service';
import { SaasStandingTenantController } from './saas-standing-tenant.controller';

const TENANT = '22222222-2222-4222-8222-222222222222';
const SUB = '11111111-1111-4111-8111-111111111111';
const NOW = new Date('2027-02-10T00:00:00Z');

interface Fake {
  sub: Record<string, unknown> | null;
  policies?: Record<string, unknown>[];
  term?: Record<string, unknown> | null;
  intents?: { status: string; disputed?: boolean }[];
  since?: Date | null;
  cancellation?: Record<string, unknown> | null;
}

function fakePrisma(f: Fake) {
  const intents = f.intents ?? [];
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ now: NOW }]),
    tenant_subscription: { findFirst: jest.fn(async () => f.sub) },
    subscription_policies: { findMany: jest.fn(async () => f.policies ?? []) },
    subscription_terms: { findFirst: jest.fn(async () => f.term ?? null) },
    collection_intents: {
      findFirst: jest.fn(
        async ({ where }: { where: { status?: string } }) =>
          intents.find((i) => !where.status || i.status === where.status) ??
          null,
      ),
      count: jest.fn(async () => intents.filter((i) => i.disputed).length),
    },
    subscription_transitions: {
      findFirst: jest.fn(async () =>
        f.since ? { recorded_at: f.since } : null,
      ),
    },
    subscription_cancellations: {
      findFirst: jest.fn(async () => f.cancellation ?? null),
    },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    svc: new SaasLifecycleReadService(prisma as unknown as PrismaService),
  };
}

const subscription = (over: Record<string, unknown> = {}) => ({
  id: SUB,
  tenant_id: TENANT,
  status: 'active',
  version: 4,
  current_period_start: new Date('2027-01-31T00:00:00Z'),
  current_period_end: new Date('2027-02-28T00:00:00Z'),
  cancel_at_period_end: false,
  tenants: { timezone: 'Africa/Nairobi' },
  ...over,
});

const term = {
  id: 'term-1',
  term_no: 1,
  starts_at: new Date('2027-01-31T00:00:00Z'),
  ends_at: new Date('2027-02-28T00:00:00Z'),
  plan_version_id: 'plan-v1',
  price_version_id: 'price-v1',
  currency: 'KES',
  amount: new Prisma.Decimal('1500.5'),
  status: 'active',
  source: 'renewal',
};

/** US-93.5, FR-010: the tenant's own standing with the minimum-rights notice. */
describe('US-93.5 / FR-010 subscription standing read', () => {
  it('US-93.5 no subscription is null, never an invented free plan', async () => {
    const { svc, tx } = fakePrisma({ sub: null });
    await expect(svc.standing(TENANT)).resolves.toEqual({ subscription: null });
    expect(tx.tenant_subscription.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: TENANT } }),
    );
  });

  it('US-93.5 shows state, version, timezone, the exact-decimal term and the policy version', async () => {
    const { svc, tx } = fakePrisma({
      sub: subscription(),
      term,
      policies: [
        {
          id: 'pol-1',
          tenant_id: TENANT,
          policy_version: 2,
          grace_period_hours: 72,
          skew_tolerance_seconds: 60,
          outage_rule: null,
          allows_immediate_cancel: false,
          minimum_rights: [],
        },
      ],
    });
    const { subscription: s } = await svc.standing(TENANT);
    expect(s).toMatchObject({
      id: SUB,
      status: 'active',
      version: 4,
      timezone: 'Africa/Nairobi',
      current_period_end: '2027-02-28T00:00:00.000Z',
      policy_version: '2',
      notices: [],
      payment: null,
      cancellation: null,
    });
    expect(s?.current_term).toMatchObject({
      amount: '1500.500000',
      currency: 'KES',
      term_no: 1,
    });
    expect(tx.subscription_terms.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          subscription_id: SUB,
        }),
      }),
    );
  });

  it('FR-010 past-due keeps the minimum rights and states when the restriction took effect', async () => {
    const since = new Date('2027-02-05T08:00:00Z');
    const { svc } = fakePrisma({
      sub: subscription({ status: 'past_due' }),
      since,
      policies: [
        {
          id: 'pol-1',
          tenant_id: TENANT,
          policy_version: 3,
          grace_period_hours: 72,
          skew_tolerance_seconds: 60,
          outage_rule: 'retain_access',
          allows_immediate_cancel: false,
          minimum_rights: ['tenant.records.export'],
        },
      ],
    });
    const { subscription: s } = await svc.standing(TENANT);
    const notice = s?.notices.find((n) => n.code === 'MINIMUM_RIGHTS_RETAINED');
    expect(notice?.effective_at).toBe(since.toISOString());
    expect(notice?.retained_operations).toEqual(
      expect.arrayContaining([
        ...MINIMUM_RIGHTS_OPERATIONS,
        'tenant.records.export',
      ]),
    );
    expect(notice?.message).toMatch(/sign in/);
  });

  it('FR-010 a disputed payment alone also shows the minimum-rights notice', async () => {
    const { svc } = fakePrisma({
      sub: subscription(),
      intents: [{ status: 'pending', disputed: true }],
    });
    const { subscription: s } = await svc.standing(TENANT);
    expect(s?.notices.map((n) => n.code)).toContain('MINIMUM_RIGHTS_RETAINED');
  });

  it('US-93.5 an indeterminate payment is "being confirmed", never settled or past-due', async () => {
    const { svc } = fakePrisma({
      sub: subscription(),
      intents: [{ status: 'settled' }, { status: 'indeterminate' }],
    });
    const { subscription: s } = await svc.standing(TENANT);
    expect(s?.status).toBe('active');
    expect(s?.payment).toEqual({
      status: 'indeterminate',
      indeterminate: true,
      next_check_at: null,
    });
    expect(s?.notices.map((n) => n.code)).toEqual(['PAYMENT_BEING_CONFIRMED']);
  });

  it('US-93.5 a scheduled cancellation shows its effective time and recorded consequences', async () => {
    const { svc } = fakePrisma({
      sub: subscription({ status: 'cancelled', cancel_at_period_end: true }),
      cancellation: {
        id: 'cancel-1',
        effective_at: new Date('2027-02-28T00:00:00Z'),
        consequences: {
          currencies: [
            {
              currency: 'KES',
              settled: '1500.000000',
              outstanding: '0.000000',
              refunded: '0.000000',
              forgiven: '0.000000',
            },
          ],
        },
      },
    });
    const { subscription: s } = await svc.standing(TENANT);
    expect(s?.cancellation?.effective_at).toBe('2027-02-28T00:00:00.000Z');
    expect(s?.notices[0]).toMatchObject({
      code: 'CANCELLATION_EFFECTIVE',
      effective_at: '2027-02-28T00:00:00.000Z',
    });
  });

  it('FR-002 admitted_operations lists only what the active profile admits (nothing today)', async () => {
    const { svc } = fakePrisma({ sub: subscription() });
    const { subscription: s } = await svc.standing(TENANT);
    expect(s?.admitted_operations).toEqual([]);
  });

  it('US-93.5 the route derives the tenant from the principal and refuses without one', () => {
    const reads = {
      standing: jest.fn().mockResolvedValue({ subscription: null }),
    };
    const controller = new SaasStandingTenantController(
      reads as unknown as SaasLifecycleReadService,
    );
    void controller.standing({
      user: { tenant_id: TENANT },
    } as unknown as Request);
    expect(reads.standing).toHaveBeenCalledWith(TENANT);
    let thrown: unknown;
    try {
      void controller.standing({} as Request);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toMatchObject({ code: 'AUTH.TENANT.MISMATCH' });
    expect(reads.standing).toHaveBeenCalledTimes(1);
  });

  it('FR-010 / FR-003 the read is a retained minimum right, still gated by its own catalogue operation', () => {
    const handler = SaasStandingTenantController.prototype
      .standing as unknown as object;
    expect(Reflect.getMetadata(CATALOGUE_OPERATION_KEY, handler)).toBe(
      'saas.subscription.read',
    );
    expect(MINIMUM_RIGHTS_OPERATIONS).toContain('saas.subscription.read');
    expect(
      Reflect.getMetadata(SKIP_SUBSCRIPTION_KEY, SaasStandingTenantController),
    ).toBe(true);
    expect(
      Reflect.getMetadata(ROLES_KEY, SaasStandingTenantController),
    ).toEqual(['admin', 'owner']);
    expect(findBinding('saas.subscription.read')).toMatchObject({
      method: 'GET',
      path: '/subscription/standing',
    });
    expect(
      admitOperation('saas.subscription.read', ACTIVE_RELEASE_PROFILE).admitted,
    ).toBe(false);
  });
});
