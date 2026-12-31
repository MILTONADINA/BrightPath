/**
 * Feature 06 FR-016: a hostel bill has no identity of its own. It is the same
 * obligation a fee batch writes (feature 19 FR-019.a: the fee lineage, over all
 * policies and versions, in the term), so either one refuses after the other.
 */
import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';
import {
  splitAlreadyBilled,
  type LearnerPolicyYear,
} from '../finance-collection/obligations/finance-obligation-billed.helper';
import type { FrozenFeeLine } from '../finance-collection/obligations/finance-obligation-capture.helper';

export async function assertPeriodUnbilled(
  tx: Prisma.TransactionClient,
  who: LearnerPolicyYear & { termId: string },
  lines: readonly FrozenFeeLine[],
): Promise<void> {
  const live = {
    tenant_id: who.tenantId,
    organization_id: who.organizationId,
    student_id: who.studentId,
    deleted_at: null,
    status: { notIn: TERMINAL_CREDIT_STATUSES },
  };
  const { billed, unrecorded } = await splitAlreadyBilled(tx, who, lines);
  const samePolicy = await tx.invoices.findFirst({
    where: {
      ...live,
      term_id: who.termId,
      fee_policy_versions: { is: { policy_id: who.policyId } },
    },
    select: { id: true },
  });
  if (billed.length === 0 && unrecorded.length === 0 && !samePolicy) return;
  const held = await tx.invoices.findMany({
    where: { ...live, academic_year_id: who.academicYearId },
    select: { invoice_number: true, term_id: true },
    orderBy: { invoice_number: 'asc' },
    take: 100,
  });
  const under = held.find((row) => row.term_id === who.termId) ?? held[0];
  throw new ConflictException(
    `This period is already billed under invoice ${under?.invoice_number}; a difference in price is a matter for finance.`,
  );
}
