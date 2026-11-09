import { createManualRefundRequest } from './refund-create.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

const relationGuard = jest.mocked(lockAndAssertPaymentRelations);

const TENANT = 'tenant-refund-audit';
const PAYMENT = '55555555-5555-4555-8555-555555555555';
const ACTOR = 'actor-refund-audit';

// Regression (ledger finance-F1, INV-MONEY-018): refund CREATION moves money
// state (a new pending refund against a payment) and must write its audit row
// with the transaction client inside the same transaction. PR #496 covered
// refund processing only; this spec fails if creation writes no audit row, or
// writes it outside the transaction.
function makeDb(auditRejection?: Error) {
  const payment = {
    id: PAYMENT,
    student_id: 'student-refund-audit',
    amount: '100.00',
    currency: 'KES',
    status: 'completed',
    payment_method: 'cash',
    metadata: null,
  };
  const created = {
    id: 'refund-created-audit',
    tenant_id: TENANT,
    payment_id: PAYMENT,
    amount: '40.00',
    status: 'pending',
  };
  const tx = {
    payments: { findFirst: jest.fn().mockResolvedValue(payment) },
    refunds: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue(created),
    },
    payment_reversals: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
    audit_logs: {
      create: auditRejection
        ? jest.fn().mockRejectedValue(auditRejection)
        : jest.fn().mockResolvedValue({ id: 'audit-refund-created' }),
    },
  };
  const prisma = {
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };
  return { prisma, tx, created };
}

const dto = () => ({
  payment_id: PAYMENT,
  amount: '40.00',
  reason: 'Overcharged on the term fee',
  refund_method: 'cash',
});

describe('refund creation audit is transactional (INV-MONEY-018)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    relationGuard.mockResolvedValue(undefined);
  });

  it('writes the refund-created audit row on the money transaction client', async () => {
    const { prisma, tx, created } = makeDb();

    await expect(
      createManualRefundRequest(prisma as never, TENANT, ACTOR, dto()),
    ).resolves.toBe(created);

    expect(tx.refunds.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        action: 'CREATE',
        resource_type: 'Refund',
        resource_id: created.id,
        changes: expect.objectContaining({
          action: 'create',
          paymentId: PAYMENT,
          amount: '40.00',
          refundMethod: 'cash',
        }),
        status: 'success',
      }),
    });
  });

  it('fails the refund creation when its audit row cannot be written', async () => {
    const { prisma, tx } = makeDb(new Error('audit persistence unavailable'));

    await expect(
      createManualRefundRequest(prisma as never, TENANT, ACTOR, dto()),
    ).rejects.toThrow('audit persistence unavailable');
    expect(tx.refunds.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('does not write the audit row when the refund is refused', async () => {
    const { prisma, tx } = makeDb();
    tx.payments.findFirst.mockResolvedValueOnce({
      id: PAYMENT,
      student_id: 'student-refund-audit',
      amount: '100.00',
      currency: 'KES',
      status: 'pending',
      payment_method: 'cash',
      metadata: null,
    });

    await expect(
      createManualRefundRequest(prisma as never, TENANT, ACTOR, dto()),
    ).rejects.toThrow(/only completed\/paid payments are refundable/);
    expect(tx.refunds.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
