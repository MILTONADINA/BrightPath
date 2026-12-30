import { Prisma } from '@prisma/client';
import { readCompleteSet } from '../../common/complete-read.helper';
import { TERMINAL_CREDIT_STATUSES } from '../../finance/invoice-status';
import type { FrozenFeeLine } from './finance-obligation-capture.helper';

type Tx = Prisma.TransactionClient;

/** Versions of the few items one learner is charged; more is refused. */
const LINEAGE_CEILING = 5_000;

export interface LearnerPolicyYear {
  tenantId: string;
  organizationId: string;
  studentId: string;
  policyId: string;
  academicYearId: string;
  termId: string | null;
}

/**
 * Every row of the due items' supersede chains (`item_key`), so a fee is known
 * by its lineage and not by whichever row is current.
 */
async function lineageOf(tx: Tx, who: LearnerPolicyYear, itemIds: string[]) {
  const school = {
    tenant_id: who.tenantId,
    organization_id: who.organizationId,
  };
  if (itemIds.length === 0) return [];
  const due = await tx.finance_fee_items.findMany({
    where: { id: { in: itemIds }, ...school },
    select: { item_key: true },
    take: itemIds.length,
  });
  return readCompleteSet(
    'fee item lineage',
    (take, cursorId) =>
      tx.finance_fee_items.findMany({
        where: {
          ...school,
          item_key: { in: due.map((row) => row.item_key) },
        },
        select: { id: true, item_key: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: LINEAGE_CEILING },
  );
}

/**
 * features/feature-19 FR-019.a (ledgers BM-142, BM-164): a yearly structure
 * or a year-wide item is billed once per learner, policy and academic year,
 * whichever batch or version issued it, the item by its lineage. A supersede
 * keeps the term, so a per-term line is already held to once a term by the
 * policy-and-term check. Call it inside the transaction that writes the
 * obligation, under the tenant's finance writer lock.
 */
export async function splitAlreadyBilled(
  tx: Tx,
  who: LearnerPolicyYear,
  lines: readonly FrozenFeeLine[],
): Promise<{ due: FrozenFeeLine[]; billed: FrozenFeeLine[] }> {
  // Only an explicit per-term line in a term batch is left to the term check;
  // every other structure line, whatever it says, is held to once a year.
  const perTerm = (line: FrozenFeeLine) =>
    line.period === 'TERM' && who.termId !== null;
  const structureIds = lines.flatMap((line) =>
    perTerm(line) ? [] : (line.fee_structure_id ?? []),
  );
  const lineage = await lineageOf(
    tx,
    who,
    lines.flatMap((line) => line.fee_item_id ?? []),
  );
  if (structureIds.length + lineage.length === 0) {
    return { due: [...lines], billed: [] };
  }
  const held = await tx.invoice_items.findMany({
    where: {
      tenant_id: who.tenantId,
      OR: [
        { fee_structure_id: { in: structureIds } },
        { source_fee_item_id: { in: lineage.map((row) => row.id) } },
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
    take: structureIds.length + lineage.length,
  });
  const keyOf = new Map(lineage.map((row) => [row.id, row.item_key]));
  const heldStructures = new Set(held.map((row) => row.fee_structure_id));
  const heldKeys = new Set(
    held.flatMap((row) => keyOf.get(row.source_fee_item_id ?? '') ?? []),
  );
  const isBilled = (line: FrozenFeeLine) => {
    if (!line.fee_item_id) {
      return !perTerm(line) && heldStructures.has(line.fee_structure_id);
    }
    const key = keyOf.get(line.fee_item_id);
    return !line.term_id && !!key && heldKeys.has(key);
  };
  return {
    due: lines.filter((line) => !isBilled(line)),
    billed: lines.filter(isBilled),
  };
}
