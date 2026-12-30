import { assertWithinApprovalPolicy } from '../finance-approval-policy-gate.helper';
import { settlementHeadroom } from '../finance-corrections-headroom.helper';
import { approvedAggregate } from './correction-fixtures';
import {
  CORRECTION,
  STUDENT,
  SCHOOL,
  SETTLEMENT,
  TENANT,
  prismaMock,
  principal,
} from './row-fixtures';

/**
 * INV-TRUTH-004: money decisions use the database aggregate over every
 * approved correction. The doubles return a capped prefix from findMany (1000
 * rows) while the aggregate holds the true total, so any prefix computation
 * gives a different, wrong answer.
 */
const CAP = 1000;
const prefix = (each: bigint) =>
  Array.from({ length: CAP }, () => ({ amount_minor: each }));

describe('FR-011 / FR-024 correction totals are database aggregates (INV-TRUTH-004)', () => {
  it('FR-011 headroom subtracts the sum of every approved correction, not a capped prefix', async () => {
    const prisma = prismaMock();
    prisma.ledger_corrections.findMany.mockResolvedValue(prefix(100n));
    prisma.ledger_corrections.aggregate.mockResolvedValue({
      _count: { _all: 1500 },
      _sum: { amount_minor: 150000n },
    });
    const head = await settlementHeadroom(prisma as never, principal(), {
      id: SETTLEMENT,
      amount_minor: 200000n,
      currency: 'KES',
    });
    expect(head).toEqual({ remaining: 50000n, version: 1500 });
    expect(prisma.ledger_corrections.aggregate.mock.calls[0][0]).toEqual({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        source_kind: 'settlement',
        source_id: SETTLEMENT,
        decision: { is: { decision: 'approved' } },
      },
      _count: { _all: true },
      _sum: { amount_minor: true },
    });
  });

  it('FR-011 headroom with no approved correction is the whole settled amount', async () => {
    const prisma = prismaMock();
    prisma.ledger_corrections.aggregate.mockResolvedValue(
      approvedAggregate([]),
    );
    const head = await settlementHeadroom(prisma as never, principal(), {
      id: SETTLEMENT,
      amount_minor: 200000n,
      currency: 'KES',
    });
    expect(head).toEqual({ remaining: 200000n, version: 0 });
  });

  it('FR-011 headroom refuses a null sum over counted corrections rather than reading it as zero', async () => {
    const prisma = prismaMock();
    prisma.ledger_corrections.aggregate.mockResolvedValue({
      _count: { _all: 2 },
      _sum: { amount_minor: null },
    });
    await expect(
      settlementHeadroom(prisma as never, principal(), {
        id: SETTLEMENT,
        amount_minor: 200000n,
        currency: 'KES',
      }),
    ).rejects.toThrow('approved correction total unavailable');
  });

  it('FR-024 the approval limit applies to the sum of every approved correction in the window, not a capped prefix', async () => {
    const prisma = prismaMock();
    prisma.finance_approval_policies.findFirst.mockResolvedValue({
      single_approver_limit_minor: 50000n,
      aggregation_window_days: 30,
    });
    prisma.ledger_corrections.findMany.mockResolvedValue(prefix(10n));
    prisma.ledger_corrections.aggregate.mockResolvedValue({
      _sum: { amount_minor: 45000n },
    });
    const correction = {
      id: CORRECTION,
      student_id: STUDENT,
      currency: 'KES',
      amount_minor: 10000n,
    };
    await expect(
      assertWithinApprovalPolicy(prisma as never, principal(), correction),
    ).rejects.toMatchObject({ status: 403 });
    expect(
      prisma.ledger_corrections.aggregate.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      currency: 'KES',
      id: { not: CORRECTION },
    });
  });
});
