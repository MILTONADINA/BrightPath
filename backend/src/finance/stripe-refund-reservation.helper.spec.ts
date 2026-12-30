import { PrismaService } from '../prisma/prisma.service';
import {
  persistStripeRefundOperationResult,
  reserveStripeRefundOperation,
} from './stripe-refund-reservation.helper';
import { mapStripeRefundResult } from './stripe-refund-provider.helper';

// PENDING-MIGRATION-COVERAGE: stripe_financial_effects @ 20260814120000_atomic_stripe_financial_lifecycle.sql

const TENANT = 'tenant-1';
const PAYMENT = '11111111-1111-4111-8111-111111111111';
const OPERATION = '22222222-2222-4222-8222-222222222222';
const PRIOR_OPERATION = '33333333-3333-4333-8333-333333333333';

function marker(overrides: Record<string, unknown> = {}) {
  return {
    __stripeRefundReservation: true,
    operation_id: PRIOR_OPERATION,
    payment_id: PAYMENT,
    payment_intent_id: 'pi_1',
    requested_amount: '40.00',
    reserved_amount: '40.00',
    currency: 'USD',
    baseline_refunded_amount: '20.00',
    ...overrides,
  };
}

function makePrisma(args: {
  metadata?: unknown;
  prior?: unknown;
  rows?: unknown[];
  effects?: unknown[];
  poisoned?: boolean;
  manualRefundTotal?: string;
}) {
  const tx = {
    $queryRaw: jest.fn().mockImplementation((query) => {
      const sql = query.strings.join(' ');
      if (sql.includes('locked_payment AS MATERIALIZED')) {
        return [{ payments: 1n }];
      }
      if (sql.includes('stripe_financial_effects')) return args.effects ?? [];
      return [
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: args.poisoned ?? false,
        },
      ];
    }),
    payments: {
      findFirst: jest.fn().mockResolvedValue({
        amount: '100.00',
        payment_reference: 'pi_1',
        metadata: args.metadata ?? null,
      }),
    },
    refunds: {
      aggregate: jest.fn().mockResolvedValue({
        _sum: { amount: args.manualRefundTotal ?? '0.00' },
      }),
    },
    idempotency_keys: {
      findUnique: jest.fn().mockResolvedValue(args.prior ?? null),
      findMany: jest.fn().mockResolvedValue(
        (args.rows ?? []).map((response, index) => ({
          response,
          created_at: new Date(index),
        })),
      ),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  const prisma = {
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    idempotency_keys: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  } as unknown as PrismaService;
  return { prisma, tx };
}

const args = (requestedAmount = '40.00') => ({
  tenantId: TENANT,
  paymentId: PAYMENT,
  paymentIntentId: 'pi_1',
  operationId: OPERATION,
  requestedAmount,
  currency: 'USD',
});

describe('Stripe refund durable reservation [PENDING MIGRATION — NOT DEPLOYED: stripe_financial_effects]', () => {
  it('locks the payment and reserves exact remaining headroom before provider I/O', async () => {
    const { prisma, tx } = makePrisma({
      metadata: { refunded_amount: '20.00' },
    });
    const state = await reserveStripeRefundOperation(prisma, args());

    expect(tx.$queryRaw).toHaveBeenCalledTimes(3);
    expect(tx.idempotency_keys.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        key: state.key,
        tenant_id: TENANT,
        path: `/finance/stripe-refund/${PAYMENT}`,
        response: expect.objectContaining({
          baseline_refunded_amount: '20.00',
          reserved_amount: '40.00',
          requested_amount: '40.00',
        }),
      }),
    });
  });

  it('refuses to reserve provider money against a relation-poisoned payment', async () => {
    const { prisma, tx } = makePrisma({ poisoned: true });

    await expect(reserveStripeRefundOperation(prisma, args())).rejects.toThrow(
      /relation ownership could not be established/,
    );
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('counts a prior accepted reservation with the webhook baseline exactly once', async () => {
    const { prisma, tx } = makePrisma({
      metadata: { refunded_amount: '20.00' },
      rows: [
        marker({
          provider_result: {
            success: true,
            refund_id: 're_prior',
            status: 'completed',
          },
        }),
      ],
    });

    await expect(
      reserveStripeRefundOperation(prisma, args('40.01')),
    ).rejects.toThrow(/headroom 40\.00/);
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it.each([
    { refunded_amount: '-1.00' },
    { refunded_amount: 'not-money' },
    { refunded_amount: '1.001' },
    'not-an-object',
  ])(
    'fails closed on malformed legacy refund metadata %#',
    async (metadata) => {
      const { prisma, tx } = makePrisma({ metadata });
      await expect(
        reserveStripeRefundOperation(prisma, args()),
      ).rejects.toThrow('financial history is not canonical');
      expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
    },
  );

  it('includes the durable refund-effect ledger in provider headroom', async () => {
    const { prisma, tx } = makePrisma({
      metadata: { refunded_amount: '20.00' },
      effects: [
        {
          effect_type: 'refund_aggregate',
          effect_id: 'charge_refunds',
          active_amount: '30.00',
          state: 'active',
        },
      ],
    });
    await expect(
      reserveStripeRefundOperation(prisma, args('70.01')),
    ).rejects.toThrow(/headroom 70\.00/);
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('subtracts manual refunds and every active dispute before reserving provider headroom', async () => {
    const { prisma, tx } = makePrisma({
      metadata: {
        manual_refund_version: 'v1',
        manual_refund_representation: 'table_v1',
        manual_refunded_amount: '20.00',
        manual_refund_allocations: [
          {
            invoice_id: '33333333-3333-4333-8333-333333333333',
            amount: '20.00',
          },
        ],
        refunded_amount: '0.00',
        stripe_disputed_amount: '0.00',
      },
      manualRefundTotal: '20.00',
      effects: [
        {
          effect_type: 'refund_aggregate',
          effect_id: 'charge_refunds',
          active_amount: '10.00',
          state: 'active',
        },
        {
          effect_type: 'dispute',
          effect_id: 'dp_1',
          active_amount: '30.00',
          state: 'withdrawn',
        },
      ],
    });

    await expect(
      reserveStripeRefundOperation(prisma, args('40.01')),
    ).rejects.toThrow(/headroom 40\.00/);
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('restores only the durably reinstated dispute headroom', async () => {
    const { prisma, tx } = makePrisma({
      effects: [
        {
          effect_type: 'dispute',
          effect_id: 'dp_1',
          active_amount: '0.00',
          state: 'reinstated',
        },
      ],
    });

    await expect(
      reserveStripeRefundOperation(prisma, args('100.00')),
    ).resolves.toBeDefined();
    expect(tx.idempotency_keys.create).toHaveBeenCalled();
  });

  it('fails closed when an aggregate advance cannot identify local versus external refunds', async () => {
    const { prisma, tx } = makePrisma({
      rows: [
        marker({
          baseline_refunded_amount: '10.00',
          requested_amount: '20.00',
          reserved_amount: '20.00',
        }),
      ],
      effects: [
        {
          effect_type: 'refund_aggregate',
          effect_id: 'charge_refunds',
          active_amount: '30.00',
          state: 'active',
        },
      ],
    });

    await expect(
      reserveStripeRefundOperation(prisma, args('1.00')),
    ).rejects.toThrow(/identity-level reconciliation/);
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it.each([
    { arbitrary: true },
    marker({ reserved_amount: '-1.00' }),
    marker({ payment_id: '33333333-3333-4333-8333-333333333333' }),
    marker({ requested_amount: '40.00', reserved_amount: '1.00' }),
    marker({
      provider_result: { success: false, refund_id: '', status: 'failed' },
    }),
    marker({
      provider_result: {
        success: false,
        refund_id: 're_1',
        status: 'failed',
        extra: true,
      },
    }),
  ])('rejects an ambiguous reservation-history row %#', async (row) => {
    const { prisma, tx } = makePrisma({ rows: [row] });

    await expect(
      reserveStripeRefundOperation(prisma, args('1.00')),
    ).rejects.toThrow(/reservation history is not canonical/);
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it.each([
    marker({ provider_result: [] }),
    marker({
      provider_result: {
        success: true,
        refund_id: 're_completed',
        status: 'completed',
        failure_reason: 'contradictory',
      },
    }),
    marker({
      provider_result: {
        success: true,
        refund_id: '',
        status: 'pending',
      },
    }),
  ])('rejects a noncanonical durable provider result %#', async (row) => {
    const { prisma, tx } = makePrisma({ rows: [row] });

    await expect(
      reserveStripeRefundOperation(prisma, args('1.00')),
    ).rejects.toThrow(/reservation history is not canonical/);
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('rejects a manual-refund aggregate that loses versioned metadata history', async () => {
    const { prisma, tx } = makePrisma({
      metadata: {
        manual_refund_version: 'v1',
        manual_refunded_amount: '20.00',
      },
      manualRefundTotal: '10.00',
    });

    await expect(
      reserveStripeRefundOperation(prisma, args('1.00')),
    ).rejects.toThrow('Stripe refund history is not canonical');
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('keeps unusable Stripe 2xx refund bodies reserved as ambiguous', () => {
    expect(mapStripeRefundResult({ status: 'succeeded' })).toMatchObject({
      success: false,
      status: 'pending',
    });
    expect(
      mapStripeRefundResult({ id: 're_1', status: 'future_state' }),
    ).toMatchObject({ success: false, refund_id: 're_1', status: 'pending' });
    expect(
      mapStripeRefundResult({ id: 're_1', status: 'failed' }),
    ).toMatchObject({ success: false, refund_id: 're_1', status: 'failed' });
  });

  it('replays a durably recorded provider result without admitting a new operation', async () => {
    const result = {
      success: true,
      refund_id: 're_existing',
      status: 'completed' as const,
    };
    const existing = marker({
      operation_id: OPERATION,
      provider_result: result,
    });
    const { prisma, tx } = makePrisma({ prior: { response: existing } });

    await expect(
      reserveStripeRefundOperation(prisma, args()),
    ).resolves.toMatchObject({ replayResult: result });
    expect(tx.idempotency_keys.findMany).not.toHaveBeenCalled();
    expect(tx.idempotency_keys.create).not.toHaveBeenCalled();
    // The prior reservation is read only inside the caller's tenant.
    expect(tx.idempotency_keys.findUnique).toHaveBeenCalledWith({
      where: {
        key: `finance:stripe-refund:${TENANT}:${PAYMENT}:${OPERATION}`,
        tenant_id: TENANT,
      },
    });
  });

  it('persists the provider decision on the pre-existing reservation', async () => {
    const { prisma } = makePrisma({});
    const state = await reserveStripeRefundOperation(prisma, args());
    const result = {
      success: true,
      refund_id: 're_1',
      status: 'pending' as const,
    };
    await persistStripeRefundOperationResult(prisma, state, result);

    expect(prisma.idempotency_keys.updateMany).toHaveBeenCalledWith({
      where: { key: state.key, tenant_id: TENANT },
      data: expect.objectContaining({
        status_code: 200,
        response: expect.objectContaining({ provider_result: result }),
      }),
    });
  });

  it('does not persist a malformed terminal-failure decision', async () => {
    const { prisma } = makePrisma({});
    const state = await reserveStripeRefundOperation(prisma, args());

    await expect(
      persistStripeRefundOperationResult(prisma, state, {
        success: false,
        refund_id: '',
        status: 'failed',
      }),
    ).rejects.toThrow('Stripe refund result is not canonical');
    expect(prisma.idempotency_keys.updateMany).not.toHaveBeenCalled();
  });
});
