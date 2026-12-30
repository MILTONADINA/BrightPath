import { assertWithinApprovalPolicy } from '../finance-approval-policy-gate.helper';
import { approvedAggregate } from './correction-fixtures';
import { prismaMock, principal, CORRECTION, STUDENT } from './row-fixtures';

const correction = {
  id: CORRECTION,
  student_id: STUDENT,
  currency: 'KES',
  amount_minor: 30000n,
};

describe('FR-024 approval thresholds only from reviewed, versioned, currency-aware policy', () => {
  it('queries only an approved policy for the correction currency', async () => {
    const prisma = prismaMock();
    await assertWithinApprovalPolicy(prisma as never, principal(), correction);
    expect(
      prisma.finance_approval_policies.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      currency: 'KES',
      approval: { isNot: null },
    });
  });

  it('aggregates split requests for the same learner inside the window', async () => {
    const prisma = prismaMock();
    prisma.finance_approval_policies.findFirst.mockResolvedValue({
      single_approver_limit_minor: 50000n,
      aggregation_window_days: 30,
    });
    prisma.ledger_corrections.aggregate.mockResolvedValue(
      approvedAggregate([25000n]),
    );
    await expect(
      assertWithinApprovalPolicy(prisma as never, principal(), correction),
    ).rejects.toMatchObject({ status: 403 });
    prisma.ledger_corrections.aggregate.mockResolvedValue(
      approvedAggregate([]),
    );
    await expect(
      assertWithinApprovalPolicy(prisma as never, principal(), correction),
    ).resolves.toBeUndefined();
  });
});
