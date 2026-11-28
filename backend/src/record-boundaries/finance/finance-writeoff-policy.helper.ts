import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { assertOperationApproved } from '../record-boundary-common.helper';

/**
 * FR-019 (BP-DEBT-WRITEOFF-001): a write-off is approved only "under a
 * separately approved policy" naming threshold, currency, notice/appeal and
 * tax/accounting treatment. No such policy is approved: the feature lists
 * write-off as post-launch (Release Status list C) and neither the feature
 * spec nor BLUEPRINT.md fixes a threshold, a notice/appeal period or a tax
 * treatment. So:
 *  - the release profile does not admit the operation (refused before any
 *    domain read), and
 *  - even with the profile admitted, no policy resolves, so the operation is
 *    still refused with FINANCE.WRITEOFF.NOT_APPROVED.
 * Values are never guessed here; they are open questions in notes.md.
 */

export interface RecordBoundaryWriteoffPolicy {
  policyVersionId: string;
  /** Highest amount one write-off may carry, per ISO currency (exact strings). */
  thresholdByCurrency: Readonly<Record<string, string>>;
  /** Notice to the payer and appeal window are decided for this policy. */
  noticeAppealDecided: boolean;
  /** Tax / accounting treatment is decided for this policy. */
  taxTreatmentDecided: boolean;
}

/** FIRST_SCHOOL_PORTAL_V1 does not admit write-offs (Release Status list C). */
export function isWriteoffProfileApproved(): boolean {
  return false;
}

const NOT_APPROVED_MESSAGE =
  'Write-offs are not enabled for this school. No write-off policy is approved.';

export function assertWriteoffProfileApproved(): void {
  assertOperationApproved(
    isWriteoffProfileApproved(),
    ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED,
    NOT_APPROVED_MESSAGE,
  );
}

/**
 * The approved write-off policy of one school, or null. No policy store exists
 * and no policy is approved, so this resolves null for every school.
 */
export function resolveApprovedWriteoffPolicy(
  _tenantId: string,
  _organizationId: string,
): Promise<RecordBoundaryWriteoffPolicy | null> {
  return Promise.resolve(null);
}

/**
 * Refuse unless an approved, fully decided policy admits this exact amount in
 * this currency. A currency the policy does not name has no threshold and is
 * refused; an amount above the threshold is refused (no partial approval).
 */
export function assertWriteoffWithinPolicy(
  policy: RecordBoundaryWriteoffPolicy | null,
  currency: string,
  amount: Prisma.Decimal,
): RecordBoundaryWriteoffPolicy {
  const threshold = policy?.thresholdByCurrency[currency];
  const admitted =
    !!policy &&
    policy.noticeAppealDecided &&
    policy.taxTreatmentDecided &&
    threshold !== undefined &&
    !amount.greaterThan(new Prisma.Decimal(threshold));
  assertOperationApproved(
    admitted,
    ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED,
    NOT_APPROVED_MESSAGE,
  );
  return policy as RecordBoundaryWriteoffPolicy;
}
