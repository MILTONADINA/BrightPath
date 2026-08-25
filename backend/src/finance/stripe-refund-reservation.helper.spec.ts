import { PrismaService } from '../prisma/prisma.service';
import {
  persistStripeRefundOperationResult,
  reserveStripeRefundOperation,
} from './stripe-refund-reservation.helper';

const TENANT = 'tenant-1';
const PAYMENT = '11111111-1111-4111-8111-111111111111';
const OPERATION = '22222222-2222-4222-8222-222222222222';

function marker(overrides: Record<string, unknown> = {}) {
  return {
    __stripeRefundReservation: true,
    operation_id: 'prior-operation',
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
}) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: PAYMENT }]),
    payments: {
      findFirst: jest.fn().mockResolvedValue({
        amount: '100.00',
        payment_reference: 'pi_1',
        metadata: args.metadata ?? null,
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

describe('Stripe refund durable reservation', () => {
  it('locks the payment and reserves exact remaining headroom before provider I/O', async () => {
    const { prisma, tx } = makePrisma({
      metadata: { refunded_amount: '20.00' },
    });
    const state = await reserveStripeRefundOperation(prisma, args());

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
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
});
