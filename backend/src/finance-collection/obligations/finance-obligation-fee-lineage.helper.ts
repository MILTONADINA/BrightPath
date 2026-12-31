import type { Prisma } from '@prisma/client';
import {
  loadFeeComponents,
  mayBeSameFee,
} from '../../finance/fee-component.helper';

type Tx = Prisma.TransactionClient;

/** A fee as a line names it: a fee structure or a fee item, never both. */
export interface FeeUse {
  structureId: string | null;
  itemId: string | null;
}
export interface DueFee extends FeeUse {
  perTerm: boolean;
}
export interface HeldFee extends FeeUse {
  /** The billed line's own period, not the invoice's: year-wide is false. */
  perTerm: boolean;
  /** The term of the invoice that billed it; null for an invoice without one. */
  termId: string | null;
  /** Billed by another policy: the reason then names both policies. */
  otherPolicy?: boolean;
}
export type FeeVerdict = 'due' | 'billed' | 'unrecorded';

interface School {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
}

/**
 * FR-019.j: `new|old` fee keys a second person approved as additional for this
 * school and year. An approval is for those two fees only, never for what
 * counts as the same fee as either: a link recorded later must not stretch it.
 */
async function approvedAdditions(tx: Tx, school: School): Promise<Set<string>> {
  const rows = await tx.finance_fee_additions.findMany({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      academic_year_id: school.academicYearId,
      approved_at: { not: null },
      withdrawn_at: null,
    },
    select: { new_fee_key: true, old_fee_key: true },
    take: 1_000,
  });
  return new Set(rows.map((row) => `${row.new_fee_key}|${row.old_fee_key}`));
}

/**
 * Which due lines this learner was already billed under their lineage, and
 * which may replace a billed fee that nobody linked to them. Any billed fee of
 * the same category and grade in the line's period counts, whatever else was
 * recorded; a fee the version still holds is a different fee, not a replaced
 * one. Two due lines of one lineage are never both billed.
 */
export async function judgeFees(
  tx: Tx,
  school: School,
  lines: readonly DueFee[],
  held: readonly HeldFee[],
  termId: string | null,
  /** Where in `held` the row is that billed a line, or makes it doubtful. */
  billedBy: Array<number | undefined> = [],
): Promise<FeeVerdict[]> {
  // One line and nothing billed: there is nothing to compare it with.
  if (held.length === 0 && lines.length < 2) return lines.map(() => 'due');
  const uses = [...lines, ...held];
  const { refs, find } = await loadFeeComponents(tx, school, {
    keys: [...new Set(uses.flatMap((use) => use.structureId ?? []))],
    itemIds: [...new Set(uses.flatMap((use) => use.itemId ?? []))],
  });
  const refOf = (use: FeeUse) => refs.get((use.itemId ?? use.structureId)!);
  const keyOf = (use: FeeUse) =>
    find(refOf(use)?.key ?? (use.itemId ?? use.structureId)!);
  const inVersion = new Set(lines.map(keyOf));
  const additional = held.length
    ? await approvedAdditions(tx, school)
    : new Set<string>();
  const taken = new Set<string>();
  const idOf = (use: FeeUse) => use.itemId ?? use.structureId;
  return lines.map((line, at): FeeVerdict => {
    const counted = held.filter(
      (row) =>
        !line.perTerm ||
        !(row.perTerm || refOf(row)?.termBound) ||
        row.termId === null ||
        row.termId === termId,
    );
    const key = keyOf(line);
    const settled = counted.filter((row) => keyOf(row) === key);
    if (settled.length > 0) {
      const best =
        settled.find((row) => !row.otherPolicy && idOf(row) === idOf(line)) ??
        settled.find((row) => !row.otherPolicy) ??
        settled[0];
      billedBy[at] = held.indexOf(best);
      return 'billed';
    }
    const ref = refOf(line);
    // Two policies' yearly fees are judged like one policy's (FR-019.a).
    const doubtful = counted.filter((row) => {
      const billed = refOf(row);
      // An unreadable fee is treated as the same kind: refuse, never rebill.
      return (
        !(
          row.otherPolicy &&
          (line.perTerm || row.perTerm || billed?.termBound)
        ) &&
        !inVersion.has(keyOf(row)) &&
        // An unreadable fee matches no approval.
        !(ref && billed && additional.has(`${ref.key}|${billed.key}`)) &&
        (!ref || !billed || mayBeSameFee(ref, billed))
      );
    });
    const against = doubtful.find((row) => !row.otherPolicy) ?? doubtful[0];
    if (against) billedBy[at] = held.indexOf(against);
    if (against || taken.has(key)) return 'unrecorded';
    taken.add(key);
    return 'due';
  });
}
