import { Prisma } from '@prisma/client';
import { TERMINAL_CREDIT_STATUSES } from '../../finance/invoice-status';
import type { FrozenFeeLine } from './finance-obligation-capture.helper';

type Tx = Prisma.TransactionClient;

export interface LearnerPolicyYear {
  tenantId: string;
  studentId: string;
  policyId: string;
  academicYearId: string;
}

/**
 * features/feature-19 FR-019.a (ledger BM-142): a year-wide line, a structure
 * line or an item line with no term, is billed at most once per learner,
 * policy, academic year and item, whichever batch or version issued it. Splits
 * the learner's lines into those still to bill and those already billed. Call it
 * inside the transaction that writes the obligation, under the tenant's finance
 * writer lock.
 */
export async function splitAlreadyBilled(
  tx: Tx,
  who: LearnerPolicyYear,
  lines: readonly FrozenFeeLine[],
): Promise<{ due: FrozenFeeLine[]; billed: FrozenFeeLine[] }> {
  const yearWide = lines.filter((line) => !line.term_id);
  const structureIds = yearWide.flatMap((line) => line.fee_structure_id ?? []);
  const itemIds = yearWide.flatMap((line) => line.fee_item_id ?? []);
  if (structureIds.length + itemIds.length === 0) {
    return { due: [...lines], billed: [] };
  }
  const held = await tx.invoice_items.findMany({
    where: {
      tenant_id: who.tenantId,
      OR: [
        { fee_structure_id: { in: structureIds } },
        { source_fee_item_id: { in: itemIds } },
      ],
      invoices: {
        is: {
          tenant_id: who.tenantId,
          student_id: who.studentId,
          academic_year_id: who.academicYearId,
          deleted_at: null,
          status: { notIn: TERMINAL_CREDIT_STATUSES },
          fee_policy_versions: { is: { policy_id: who.policyId } },
        },
      },
    },
    select: { fee_structure_id: true, source_fee_item_id: true },
    distinct: ['fee_structure_id', 'source_fee_item_id'],
    take: yearWide.length,
  });
  const seen = new Set(
    held.flatMap((row) => row.source_fee_item_id ?? row.fee_structure_id ?? []),
  );
  const isBilled = (line: FrozenFeeLine) =>
    !line.term_id &&
    seen.has(line.fee_item_id ?? line.fee_structure_id ?? '');
  return {
    due: lines.filter((line) => !isBilled(line)),
    billed: lines.filter(isBilled),
  };
}
