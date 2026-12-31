import type { Prisma } from '@prisma/client';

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
}
export type FeeVerdict = 'due' | 'billed' | 'unrecorded';

/** Links followed from one fee to the start of its chain. */
const DEPTH = 50;
/** Rows of the few fee chains one learner is charged; more is refused. */
const CHAIN_ROWS = 5_000;

interface School {
  tenantId: string;
  organizationId: string;
}
interface Ref {
  key: string;
  category: string;
  grade: string | null;
  /** An item bound to a term is a per-term fee. */
  termBound: boolean;
}

const kindOf = (category: string) => category.trim().toLowerCase();

/** Fees that a person, or a shared item key, says are one fee. */
function groups() {
  const up = new Map<string, string>();
  const find = (key: string): string => {
    const next = up.get(key);
    return next === undefined ? key : find(next);
  };
  const join = (a: string, b: string) => {
    const [x, y] = [find(a), find(b)];
    if (x !== y) up.set(x, y);
  };
  return { find, join };
}

/**
 * features/feature-19 FR-019.a: one lineage over structures and items. A
 * structure is its id, an item is its `item_key`, and a recorded `lineage_id`
 * of either kind links it to the fee it replaces.
 */
async function loadFees(
  tx: Tx,
  school: School,
  structureIds: string[],
  itemIds: string[],
) {
  const refs = new Map<string, Ref>();
  const { find, join } = groups();
  const seen = new Set<string>();
  const own = {
    tenant_id: school.tenantId,
    organization_id: school.organizationId,
  };
  const chosen = itemIds.length
    ? await tx.finance_fee_items.findMany({
        where: { id: { in: itemIds }, ...own },
        select: { item_key: true },
        take: itemIds.length,
      })
    : [];
  let structures = structureIds;
  let keys = chosen.map((row) => row.item_key);
  for (let depth = 0; structures.length || keys.length; depth++) {
    if (depth === DEPTH) throw new Error('Fee replacement chain is too long');
    [...structures, ...keys].forEach((key) => seen.add(key));
    const parents: string[] = [];
    const found = structures.length
      ? await tx.fee_structures.findMany({
          where: {
            id: { in: structures },
            tenant_id: school.tenantId,
            OR: [
              { organization_id: school.organizationId },
              { organization_id: null },
            ],
          },
          select: {
            id: true,
            lineage_id: true,
            category: true,
            grade_level_id: true,
          },
          take: structures.length,
        })
      : [];
    for (const row of found) {
      refs.set(row.id, {
        key: row.id,
        category: kindOf(row.category),
        grade: row.grade_level_id,
        termBound: false,
      });
      if (row.lineage_id) {
        join(row.id, row.lineage_id);
        parents.push(row.lineage_id);
      }
    }
    const items = keys.length
      ? await tx.finance_fee_items.findMany({
          where: { item_key: { in: keys }, ...own },
          select: {
            id: true,
            item_key: true,
            lineage_id: true,
            category: true,
            cohort_grade_level_id: true,
            term_id: true,
          },
          take: CHAIN_ROWS + 1,
        })
      : [];
    if (items.length > CHAIN_ROWS) {
      throw new Error('Fee item lineage is too large');
    }
    for (const row of items) {
      refs.set(row.id, {
        key: row.item_key,
        category: kindOf(row.category),
        grade: row.cohort_grade_level_id,
        termBound: !!row.term_id,
      });
      if (row.lineage_id) {
        join(row.item_key, row.lineage_id);
        parents.push(row.lineage_id);
      }
    }
    // A parent may be a structure or an item key: ask both.
    structures = [...new Set(parents)].filter((key) => !seen.has(key));
    keys = structures;
  }
  return { refs, find };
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
): Promise<FeeVerdict[]> {
  // One line and nothing billed: there is nothing to compare it with.
  if (held.length === 0 && lines.length < 2) return lines.map(() => 'due');
  const uses = [...lines, ...held];
  const { refs, find } = await loadFees(
    tx,
    school,
    [...new Set(uses.flatMap((use) => use.structureId ?? []))],
    [...new Set(uses.flatMap((use) => use.itemId ?? []))],
  );
  const refOf = (use: FeeUse) => refs.get((use.itemId ?? use.structureId)!);
  const keyOf = (use: FeeUse) =>
    find(refOf(use)?.key ?? (use.itemId ?? use.structureId)!);
  const inVersion = new Set(lines.map(keyOf));
  const heldKeys = (rows: readonly HeldFee[]) => new Set(rows.map(keyOf));
  const taken = new Set<string>();
  return lines.map((line): FeeVerdict => {
    const counted = held.filter(
      (row) =>
        !line.perTerm ||
        !(row.perTerm || refOf(row)?.termBound) ||
        row.termId === null ||
        row.termId === termId,
    );
    const key = keyOf(line);
    if (heldKeys(counted).has(key)) return 'billed';
    const ref = refOf(line);
    const mayBeReplaced = counted.some((row) => {
      const billed = refOf(row);
      // An unreadable fee is treated as the same kind: refuse, never rebill.
      return (
        !inVersion.has(keyOf(row)) &&
        (!ref ||
          !billed ||
          (ref.category === billed.category &&
            (!ref.grade || !billed.grade || ref.grade === billed.grade)))
      );
    });
    if (mayBeReplaced || taken.has(key)) return 'unrecorded';
    taken.add(key);
    return 'due';
  });
}
