import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { leafWhere } from './finance-adjustments-scope.helper';

type Db = Prisma.TransactionClient;
const DAY_MS = 86_400_000;

/**
 * BP-FINANCE-APPROVAL-POLICY-001 (FR-024, US-18.5).
 *
 * - Nothing is ever auto-approved: every correction needs a recorded decision
 *   by an actor other than its preparer, policy or not.
 * - A threshold exists only as an APPROVED, versioned, currency-specific
 *   policy whose approver differs from its preparer.
 * - The limit applies to the AGGREGATE of approved corrections for the same
 *   LEARNER and currency inside the policy window plus this one, so splitting a
 *   refund into pieces below the limit cannot evade it. The payer is free text
 *   (PAYER-TEXT-3): summing by it would let a second spelling split the sum.
 */
export async function currentApprovalPolicy(
  db: Db,
  p: FinanceAdjustmentsPrincipal,
  currency: string,
  now: Date = new Date(),
) {
  return db.finance_approval_policies.findFirst({
    where: {
      ...leafWhere(p),
      currency,
      effective_from: { lte: now },
      approval: { isNot: null },
    },
    orderBy: { version: 'desc' },
  });
}

export async function assertWithinApprovalPolicy(
  db: Db,
  p: FinanceAdjustmentsPrincipal,
  correction: {
    id: string;
    student_id: string;
    currency: string;
    amount_minor: bigint;
  },
  now: Date = new Date(),
): Promise<void> {
  const policy = await currentApprovalPolicy(db, p, correction.currency, now);
  if (!policy) return;
  const since = new Date(
    now.getTime() - policy.aggregation_window_days * DAY_MS,
  );
  // A database sum over every approved correction in the window: a capped
  // read summed only a prefix, so enough small pieces could evade the limit.
  const prior = await db.ledger_corrections.aggregate({
    where: {
      ...leafWhere(p),
      student_id: correction.student_id,
      currency: correction.currency,
      id: { not: correction.id },
      decision: { is: { decision: 'approved', created_at: { gte: since } } },
    },
    _sum: { amount_minor: true },
  });
  const aggregate = (prior._sum.amount_minor ?? 0n) + correction.amount_minor;
  if (aggregate > policy.single_approver_limit_minor) {
    throw new DomainException(
      ErrorCode.FINANCE_APPROVAL_LIMIT_EXCEEDED,
      'Aggregate corrections exceed the approved single-approver limit',
    );
  }
}
