import { latestLatenessClassification } from './lms-assignment-attempt.helper';

const DUE = new Date('2026-11-20T11:00:00Z');
const scope = { tenantId: 'tenant-1', organizationId: 'school-x' };

function prismaWith(
  fact: {
    is_late: boolean;
    deadline_instant: Date | null;
    receipt_id: string | null;
  },
  receipt: { received_at: Date | null; client_captured_at: Date | null } | null,
) {
  const receiptLookup = jest.fn().mockResolvedValue(receipt);
  return {
    receiptLookup,
    prisma: {
      assignment_lateness_facts: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      lms_lateness_facts: { findFirst: jest.fn().mockResolvedValue(fact) },
      lms_submission_receipts: { findFirst: receiptLookup },
    } as never,
  };
}

describe('GBFIX-F8 a late fact without a receipt is LATE, never ON_TIME', () => {
  it('GBFIX-F8-missing-receipt-row: is_late with a receipt id that resolves to nothing is LATE', async () => {
    const { prisma, receiptLookup } = prismaWith(
      { is_late: true, deadline_instant: DUE, receipt_id: 'r-1' },
      null,
    );
    expect(await latestLatenessClassification(prisma, scope, 'att-1')).toBe(
      'LATE',
    );
    expect(receiptLookup).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r-1', tenant_id: 'tenant-1', attempt_id: 'att-1' },
      }),
    );
  });

  it('GBFIX-F8-no-receipt-id: is_late with no receipt id is LATE', async () => {
    const { prisma } = prismaWith(
      { is_late: true, deadline_instant: DUE, receipt_id: null },
      null,
    );
    expect(await latestLatenessClassification(prisma, scope, 'att-1')).toBe(
      'LATE',
    );
  });

  it('GBFIX-F8-contradicting-receipt: a receipt at the deadline never downgrades a late fact', async () => {
    const { prisma } = prismaWith(
      { is_late: true, deadline_instant: DUE, receipt_id: 'r-1' },
      { received_at: DUE, client_captured_at: null },
    );
    expect(await latestLatenessClassification(prisma, scope, 'att-1')).toBe(
      'LATE',
    );
  });

  it('GBFIX-F8-indeterminate: capture before the deadline, receipt after, stays REVIEW_REQUIRED', async () => {
    const { prisma } = prismaWith(
      { is_late: true, deadline_instant: DUE, receipt_id: 'r-1' },
      {
        received_at: new Date(+DUE + 60_000),
        client_captured_at: new Date(+DUE - 60_000),
      },
    );
    expect(await latestLatenessClassification(prisma, scope, 'att-1')).toBe(
      'REVIEW_REQUIRED',
    );
  });

  it('GBFIX-F8-on-time: a fact that is not late stays ON_TIME', async () => {
    const { prisma } = prismaWith(
      { is_late: false, deadline_instant: DUE, receipt_id: null },
      null,
    );
    expect(await latestLatenessClassification(prisma, scope, 'att-1')).toBe(
      'ON_TIME',
    );
  });
});
