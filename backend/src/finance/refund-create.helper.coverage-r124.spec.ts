import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { createManualRefundRequest } from './refund-create.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { readStripeReversalHeadroom } from './stripe-reversal-headroom.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./stripe-reversal-headroom.helper', () => ({
  readStripeReversalHeadroom: jest.fn(),
}));

const relationGuard = jest.mocked(lockAndAssertPaymentRelations);
const readReversal = jest.mocked(readStripeReversalHeadroom);

const TENANT = 'tenant-refund-create-r124';
const PAYMENT = '11111111-1111-4111-8111-111111111111';

function makeDb(overrides: Record<string, unknown> = {}) {
  const payment = {
    id: PAYMENT,
    student_id: 'student-r124',
    amount: '100.00',
    currency: 'KES',
    status: 'completed',
    payment_method: 'cash',
    metadata: null,
    invoice_id: 'invoice-r124',
    ...((overrides.payment as Record<string, unknown> | undefined) ?? {}),
  };
  const created = {
    id: 'refund-r124',
    tenant_id: TENANT,
    payment_id: PAYMENT,
    amount: '10.00',
    status: 'pending',
  };
  const tx = {
    payments: {
      findFirst: jest.fn().mockResolvedValue(payment),
    },
    payment_reversals: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
    refunds: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: '0.00' } }),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(created),
    },
    idempotency_keys: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: {
      create: jest.fn().mockResolvedValue({ id: 'audit-r124' }),
    },
  };
  const prisma = {
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };
  return { prisma, tx, payment, created };
}

const dto = (overrides: Record<string, unknown> = {}) => ({
  payment_id: PAYMENT,
  amount: '10.00',
  reason: 'Student withdrew from the program',
  refund_method: 'cash',
  ...overrides,
});

describe('manual refund reservation boundary [R124 coverage]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    relationGuard.mockResolvedValue(undefined);
    readReversal.mockReset();
  });

  it('creates and durably finalizes an idempotent manual refund reservation', async () => {
    const { prisma, tx, created } = makeDb();

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-r124',
        dto(),
        undefined,
        'refund-operation-r124',
      ),
    ).resolves.toBe(created);

    expect(tx.idempotency_keys.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        key: ['refund-', 'operation-', 'r124'].join(''),
        tenant_id: TENANT,
        status_code: 102,
        response: expect.objectContaining({
          __manualRefundReservation: true,
          requested_amount: '10.00',
        }),
      }),
    });
    expect(tx.idempotency_keys.updateMany).toHaveBeenCalledWith({
      where: {
        key: ['refund-', 'operation-', 'r124'].join(''),
        tenant_id: TENANT,
        status_code: 102,
      },
      data: expect.objectContaining({ status_code: 201 }),
    });
    expect(tx.refunds.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        payment_id: PAYMENT,
        currency: 'KES',
        requested_by: 'actor-r124',
      }),
    });
  });

  it('replays a valid durable reservation without creating a second refund', async () => {
    const { prisma, tx, created } = makeDb();
    tx.idempotency_keys.findFirst.mockResolvedValue({
      tenant_id: TENANT,
      path: '/finance/refunds',
      response: {
        __manualRefundReservation: true,
        payment_id: PAYMENT,
        requested_amount: '10.00',
        reason: 'Student withdrew from the program',
        refund_method: 'cash',
        refund_id: created.id,
      },
    });
    tx.refunds.findFirst.mockResolvedValue(created);

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-r124',
        dto(),
        undefined,
        'refund-operation-r124',
      ),
    ).resolves.toBe(created);
    expect(tx.refunds.aggregate).not.toHaveBeenCalled();
    expect(tx.refunds.create).not.toHaveBeenCalled();
  });

  it.each([null, { __manualRefundReservation: true, payment_id: PAYMENT }])(
    'rejects an invalid prior reservation response (%j)',
    async (response) => {
      const { prisma, tx } = makeDb();
      tx.idempotency_keys.findFirst.mockResolvedValue({
        tenant_id: TENANT,
        path: '/finance/refunds',
        response,
      });

      await expect(
        createManualRefundRequest(
          prisma as never,
          TENANT,
          'actor-r124',
          dto(),
          undefined,
          'refund-operation-r124',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('INV-TENANCY-001: never reads or replays another tenant reservation under the same key', async () => {
    const { prisma, tx, created } = makeDb();
    const store = scopedRowStore('idempotency_keys', [
      {
        key: 'refund-operation-r124',
        tenant_id: 'tenant-foreign',
        path: '/finance/refunds',
        response: {
          __manualRefundReservation: true,
          payment_id: PAYMENT,
          requested_amount: '10.00',
          reason: 'Student withdrew from the program',
          refund_method: 'cash',
          refund_id: created.id,
        },
      },
    ]);
    tx.idempotency_keys.findFirst.mockImplementation(store.findFirst);
    tx.idempotency_keys.create.mockRejectedValue(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
    );

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-r124',
        dto(),
        undefined,
        'refund-operation-r124',
      ),
    ).rejects.toThrow(
      new ConflictException(
        'Idempotency-Key was already used for another refund request',
      ),
    );
    expect(tx.idempotency_keys.findFirst).toHaveBeenCalledWith({
      where: { key: 'refund-operation-r124', tenant_id: TENANT },
    });
    expect(tx.refunds.findFirst).not.toHaveBeenCalled();
    expect(tx.refunds.create).not.toHaveBeenCalled();
  });

  it('propagates a reservation insert failure that is not a key collision', async () => {
    const { prisma, tx } = makeDb();
    const failure = Object.assign(new Error('connection reset'), {
      code: 'P1017',
    });
    tx.idempotency_keys.create.mockRejectedValue(failure);

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-r124',
        dto(),
        undefined,
        'refund-operation-r124',
      ),
    ).rejects.toBe(failure);
    expect(tx.refunds.create).not.toHaveBeenCalled();
  });

  it('rejects a reservation whose durable refund row disappeared', async () => {
    const { prisma, tx, created } = makeDb();
    tx.idempotency_keys.findFirst.mockResolvedValue({
      tenant_id: TENANT,
      path: '/finance/refunds',
      response: {
        __manualRefundReservation: true,
        payment_id: PAYMENT,
        requested_amount: '10.00',
        reason: 'Student withdrew from the program',
        refund_method: 'cash',
        refund_id: created.id,
      },
    });

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-r124',
        dto(),
        undefined,
        'refund-operation-r124',
      ),
    ).rejects.toThrow('Refund idempotency record has no durable refund');
  });

  it('rejects a failed or provider-backed payment before any write', async () => {
    const failed = makeDb({ payment: { status: 'failed' } });
    await expect(
      createManualRefundRequest(
        failed.prisma as never,
        TENANT,
        'actor-r124',
        dto(),
      ),
    ).rejects.toThrow("Cannot refund a payment with status 'failed'");

    const provider = makeDb({ payment: { payment_method: 'stripe' } });
    await expect(
      createManualRefundRequest(
        provider.prisma as never,
        TENANT,
        'actor-r124',
        dto({ refund_method: 'mpesa' }),
      ),
    ).rejects.toThrow('Provider-backed refunds must use the provider-specific');
    expect(provider.tx.refunds.create).not.toHaveBeenCalled();
  });

  it('fails closed for a missing payment, zero remaining balance, and over-refund', async () => {
    const missing = makeDb({ payment: undefined });
    missing.tx.payments.findFirst.mockResolvedValue(null);
    await expect(
      createManualRefundRequest(
        missing.prisma as never,
        TENANT,
        'actor-r124',
        dto(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    const exhausted = makeDb();
    exhausted.tx.refunds.aggregate.mockResolvedValue({
      _sum: { amount: '100.00' },
    });
    await expect(
      createManualRefundRequest(
        exhausted.prisma as never,
        TENANT,
        'actor-r124',
        { payment_id: PAYMENT, reason: 'Student withdrew from the program' },
      ),
    ).rejects.toThrow('Payment has no remaining refundable amount');

    const tooLarge = makeDb();
    await expect(
      createManualRefundRequest(
        tooLarge.prisma as never,
        TENANT,
        'actor-r124',
        dto({ amount: '100.01' }),
      ),
    ).rejects.toThrow('exceeds remaining refundable amount');
  });

  it('preserves the legacy duplicate guard when no operation key is supplied', async () => {
    const duplicate = {
      id: 'refund-existing',
      refund_method: 'cash',
      reason: 'Student withdrew from the program',
    };
    const { prisma, tx } = makeDb();
    tx.refunds.findFirst.mockResolvedValue(duplicate);

    await expect(
      createManualRefundRequest(prisma as never, TENANT, 'actor-r124', dto()),
    ).resolves.toBe(duplicate);
    expect(tx.refunds.create).not.toHaveBeenCalled();

    const mismatch = makeDb();
    mismatch.tx.refunds.findFirst.mockResolvedValue({
      ...duplicate,
      refund_method: 'bank_transfer',
    });
    await expect(
      createManualRefundRequest(
        mismatch.prisma as never,
        TENANT,
        'actor-r124',
        dto(),
      ),
    ).rejects.toThrow('used different terms');
  });

  it('subtracts provider reversals and rejects noncanonical Stripe history', async () => {
    readReversal.mockResolvedValue({
      manualMinor: 0n,
      providerRefundedMinor: 2_000n,
      activeDisputedMinor: 1_000n,
    });
    const stripe = makeDb({
      payment: { payment_method: 'stripe', amount: '100.00' },
    });
    await expect(
      createManualRefundRequest(
        stripe.prisma as never,
        TENANT,
        'actor-r124',
        dto({ amount: '70.00' }),
      ),
    ).resolves.toBe(stripe.created);
    expect(readReversal).toHaveBeenCalled();

    readReversal.mockResolvedValue({
      manualMinor: 1n,
      providerRefundedMinor: 0n,
      activeDisputedMinor: 0n,
    });
    const malformed = makeDb({
      payment: { payment_method: 'stripe' },
    });
    await expect(
      createManualRefundRequest(
        malformed.prisma as never,
        TENANT,
        'actor-r124',
        dto(),
      ),
    ).rejects.toThrow('Stripe refund history is not canonical');
  });

  it('reports a failed durable finalization instead of acknowledging the refund', async () => {
    const { prisma, tx } = makeDb();
    tx.idempotency_keys.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-r124',
        dto(),
        undefined,
        'refund-operation-r124',
      ),
    ).rejects.toThrow('could not be finalized');
  });
});
