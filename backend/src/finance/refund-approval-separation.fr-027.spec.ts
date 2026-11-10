import { decidePendingRefund } from './refund-decision.helper';

jest.mock('./refund-row-lock.helper', () => ({
  lockRefundRow: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./refund-relation-identity.helper', () => ({
  assertRefundRelationIdentity: jest.fn(),
}));
jest.mock('./refund-claim', () => ({
  claimPendingRefund: jest
    .fn()
    .mockResolvedValue({ id: 'r1', status: 'approved' }),
}));

/** FR-027 / BP-PAYMENT-REFUND-AC-001: the approver differs from the requester. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const REQUESTER = '55555555-5555-4555-8555-555555555555';
const APPROVER = '66666666-6666-4666-8666-666666666666';

function prismaWith(refund: Record<string, unknown>) {
  const tx = {
    refunds: { findFirst: jest.fn().mockResolvedValue(refund) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return {
    prisma: {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    },
  };
}

const pending = {
  id: 'r1',
  status: 'pending',
  reason: 'Overpayment',
  requested_by: REQUESTER,
  payments: { student_id: 's1' },
};

describe('FR-027 refund approval separation of duties', () => {
  it('refuses approval by the requester', async () => {
    const { prisma } = prismaWith(pending);
    await expect(
      decidePendingRefund(prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: REQUESTER,
        status: 'approved',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });
  });

  it('allows approval by a different actor', async () => {
    const { prisma } = prismaWith(pending);
    await expect(
      decidePendingRefund(prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: APPROVER,
        status: 'approved',
      }),
    ).resolves.toMatchObject({ status: 'approved' });
  });

  it('still lets the requester withdraw by rejection', async () => {
    const { prisma } = prismaWith(pending);
    await expect(
      decidePendingRefund(prisma as never, {
        id: 'r1',
        tenantId: TENANT,
        approverId: REQUESTER,
        status: 'rejected',
      }),
    ).resolves.toBeDefined();
  });
});
