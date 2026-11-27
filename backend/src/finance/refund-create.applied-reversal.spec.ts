import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createManualRefundRequest } from './refund-create.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

const relationGuard = jest.mocked(lockAndAssertPaymentRelations);

const TENANT = 'tenant-applied-reversal';
const PAYMENT = '44444444-4444-4444-8444-444444444444';

type ReversalRow = {
  payment_id: string;
  tenant_id: string;
  status: 'requested' | 'applied' | 'rejected';
  amount: string;
};

/**
 * In-memory stand-in for the locked transaction. payment_reversals.aggregate
 * sums only the rows matching the where clause, as Prisma does, so the test
 * fails if the refund path stops asking for applied reversals.
 */
function makeDb(reversals: ReversalRow[]) {
  const payment = {
    id: PAYMENT,
    student_id: 'student-applied-reversal',
    amount: '100.00',
    currency: 'KES',
    status: 'completed',
    payment_method: 'cash',
    metadata: null,
    invoice_id: 'invoice-applied-reversal',
  };
  const created = {
    id: 'refund-applied-reversal',
    tenant_id: TENANT,
    payment_id: PAYMENT,
    amount: '100.00',
    status: 'pending',
  };
  const tx = {
    payments: {
      findFirst: jest.fn().mockResolvedValue(payment),
    },
    refunds: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(created),
    },
    audit_logs: {
      create: jest.fn().mockResolvedValue({ id: 'audit-applied-reversal' }),
    },
    payment_reversals: {
      aggregate: jest.fn(
        async ({
          where,
        }: {
          where: { payment_id: string; tenant_id: string; status: string };
        }) => {
          const rows = reversals.filter(
            (r) =>
              r.payment_id === where.payment_id &&
              r.tenant_id === where.tenant_id &&
              r.status === where.status,
          );
          if (rows.length === 0) return { _sum: { amount: null } };
          const total = rows.reduce(
            (sum, r) => sum.plus(new Prisma.Decimal(r.amount)),
            new Prisma.Decimal(0),
          );
          return { _sum: { amount: total.toFixed(2) } };
        },
      ),
    },
  };
  const prisma = {
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };
  return { prisma, tx, created };
}

const fullDto = () => ({
  payment_id: PAYMENT,
  reason: 'Cheque bounced after the refund was requested',
  refund_method: 'cash',
});

describe('manual refund vs applied payment reversal (BP-PAYMENT-REVERSAL-001)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    relationGuard.mockResolvedValue(undefined);
  });

  it('refuses a full refund once the reversal is applied, and creates no refund', async () => {
    const { prisma, tx } = makeDb([
      {
        payment_id: PAYMENT,
        tenant_id: TENANT,
        status: 'applied',
        amount: '100.00',
      },
    ]);

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-refund',
        fullDto(),
      ),
    ).rejects.toThrow(BadRequestException);

    expect(tx.refunds.create).not.toHaveBeenCalled();
  });

  it('refuses an explicit refund that exceeds what an applied reversal left behind', async () => {
    const { prisma, tx } = makeDb([
      {
        payment_id: PAYMENT,
        tenant_id: TENANT,
        status: 'applied',
        amount: '100.00',
      },
    ]);

    await expect(
      createManualRefundRequest(prisma as never, TENANT, 'actor-refund', {
        ...fullDto(),
        amount: '10.00',
      }),
    ).rejects.toThrow(/exceeds remaining refundable amount \(0\.00\)/);

    expect(tx.refunds.create).not.toHaveBeenCalled();
  });

  it('a requested or rejected reversal does not reduce the refundable amount', async () => {
    const { prisma, tx, created } = makeDb([
      {
        payment_id: PAYMENT,
        tenant_id: TENANT,
        status: 'requested',
        amount: '100.00',
      },
      {
        payment_id: PAYMENT,
        tenant_id: TENANT,
        status: 'rejected',
        amount: '100.00',
      },
    ]);

    await expect(
      createManualRefundRequest(
        prisma as never,
        TENANT,
        'actor-refund',
        fullDto(),
      ),
    ).resolves.toBe(created);

    expect(tx.refunds.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ amount: '100.00' }),
    });
  });
});
