import { Prisma } from '@prisma/client';
import { readCompleteSet } from '../../common/complete-read.helper';
import { TERMINAL_CREDIT_STATUSES } from '../../finance/invoice-status';
import type { FrozenFeeLine } from './finance-obligation-capture.helper';
import { billingPeriod } from '../../finance/fee-billing-period.helper';
import {
  judgeFees,
  type FeeVerdict,
} from './finance-obligation-fee-lineage.helper';

type Tx = Prisma.TransactionClient;

/** Fee lines one learner was billed from one policy in one year. */
const HELD_CEILING = 5_000;

export interface LearnerPolicyYear {
  tenantId: string;
  organizationId: string;
  studentId: string;
  policyId: string;
  academicYearId: string;
  termId: string | null;
}

/** A frozen line as the version stores it. */
interface StoredLine {
  fee_structure_id?: string | null;
  fee_item_id?: string | null;
  billing_frequency?: string | null;
}

/**
 * Whether the billed structure line was a per-term one, as its own frozen
 * version says; a term-bound item is read from the item.
 * A line that cannot be read counts for the whole year: refuse, never rebill.
 */
function billedPerTerm(row: {
  fee_structure_id: string | null;
  source_fee_item_id: string | null;
  invoices: { fee_policy_versions?: { lines: unknown } | null } | null;
}): boolean {
  const lines = row.invoices?.fee_policy_versions?.lines;
  const line = Array.isArray(lines)
    ? (lines as unknown as StoredLine[]).find((frozen) =>
        row.source_fee_item_id
          ? frozen.fee_item_id === row.source_fee_item_id
          : frozen.fee_structure_id === row.fee_structure_id,
      )
    : undefined;
  return (
    !!line?.billing_frequency &&
    billingPeriod(line.billing_frequency) === 'TERM'
  );
}

/** The fee lines this learner was billed this year, by any policy of the school. */
function billedRows(tx: Tx, who: LearnerPolicyYear) {
  return readCompleteSet(
    'billed fee lines',
    (take, cursorId) =>
      tx.invoice_items.findMany({
        where: {
          tenant_id: who.tenantId,
          OR: [
            { fee_structure_id: { not: null } },
            { source_fee_item_id: { not: null } },
          ],
          invoices: {
            is: {
              tenant_id: who.tenantId,
              organization_id: who.organizationId,
              student_id: who.studentId,
              academic_year_id: who.academicYearId,
              deleted_at: null,
              status: { notIn: TERMINAL_CREDIT_STATUSES },
              fee_policy_version_id: { not: null },
            },
          },
        },
        select: {
          id: true,
          fee_structure_id: true,
          source_fee_item_id: true,
          invoices: {
            select: {
              term_id: true,
              fee_policy_versions: {
                select: { lines: true, name: true, policy_id: true },
              },
            },
          },
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: HELD_CEILING },
  );
}

/** The line's name, saying under which other fee or policy it was billed. */
function named(
  line: FrozenFeeLine,
  perTerm: boolean,
  row: Awaited<ReturnType<typeof billedRows>>[number],
  policyId: string,
): FrozenFeeLine {
  const version = row.invoices?.fee_policy_versions;
  const stored = (version?.lines ?? []) as unknown as Array<
    StoredLine & { name?: string }
  >;
  const old = stored.find((frozen) =>
    row.source_fee_item_id
      ? frozen.fee_item_id === row.source_fee_item_id
      : frozen.fee_structure_id === row.fee_structure_id,
  )?.name;
  const parts = [
    ...(old && old !== line.name
      ? [`as ${old}${perTerm && !billedPerTerm(row) ? ' for the year' : ''}`]
      : []),
    ...(version && version.policy_id !== policyId
      ? [`by policy ${version.name}`]
      : []),
  ];
  return parts.length === 0
    ? line
    : { ...line, name: `${line.name} (already billed ${parts.join(' ')})` };
}

/**
 * features/feature-19 FR-019.a (ledgers BM-142, BM-164): a yearly structure
 * or a year-wide item is billed once per learner and academic year,
 * whichever policy, batch or version issued it, each by its lineage. A per-term
 * structure in a term batch is held to that term and to invoices without one.
 * `unrecorded` lines may replace a billed fee with no relation recorded. Call
 * it inside the transaction that writes the obligation, under the tenant's
 * finance writer lock.
 */
export async function splitAlreadyBilled(
  tx: Tx,
  who: LearnerPolicyYear,
  lines: readonly FrozenFeeLine[],
): Promise<{
  due: FrozenFeeLine[];
  billed: FrozenFeeLine[];
  unrecorded: FrozenFeeLine[];
}> {
  // Every line that is neither term-bound nor an explicit per-term line in a
  // term batch, whatever it says, is held to once a year.
  const held = await billedRows(tx, who);
  const billedBy: Array<number | undefined> = [];
  const termly = (line: FrozenFeeLine) =>
    !!line.term_id || (line.period === 'TERM' && who.termId !== null);
  const verdicts = await judgeFees(
    tx,
    who,
    lines.map((line) => ({
      structureId: line.fee_item_id ? null : (line.fee_structure_id ?? null),
      itemId: line.fee_item_id ?? null,
      perTerm: termly(line),
    })),
    held.map((row) => ({
      structureId: row.source_fee_item_id ? null : row.fee_structure_id,
      itemId: row.source_fee_item_id,
      termId: row.invoices?.term_id ?? null,
      perTerm: billedPerTerm(row),
      otherPolicy:
        row.invoices?.fee_policy_versions?.policy_id !== who.policyId,
    })),
    who.termId,
    billedBy,
  );
  const of = (verdict: FeeVerdict) =>
    lines.filter((_, at) => verdicts[at] === verdict);
  const billed = lines.flatMap((line, at) => {
    if (verdicts[at] !== 'billed') return [];
    const row = held[billedBy[at] ?? -1];
    return [row ? named(line, termly(line), row, who.policyId) : line];
  });
  return { due: of('due'), billed, unrecorded: of('unrecorded') };
}
