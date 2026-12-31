import type { Prisma } from '@prisma/client';
import { billingPeriod } from './fee-billing-period.helper';

/**
 * features/feature-19 FR-019.e: "the same fee" is one connected component of
 * the Replaces graph, over fee structures and fee items together, any
 * distance, any direction. The batch, the publication and the recording of a
 * replacement all read it here.
 */

type Db = Pick<
  Prisma.TransactionClient,
  'fee_structures' | 'finance_fee_items'
>;

/** A school, or every school of the tenant for a tenant-wide fee. */
export interface FeeSchool {
  tenantId: string;
  organizationId: string | null;
}

export interface FeeNode {
  /** The structure id, or the item key: what the graph links. */
  key: string;
  kind: 'structure' | 'item';
  name: string;
  category: string;
  grade: string | null;
  currency: string | null;
  /** An item bound to a term, or a per-term structure. */
  termBound: boolean;
  perTerm: boolean;
}

/** Links followed away from the seeds. */
const DEPTH = 50;
/** Rows of the few fee chains one read touches; more is refused. */
const CHAIN_ROWS = 5_000;

const kindOf = (category: string) => category.trim().toLowerCase();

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

async function structuresAt(db: Db, school: FeeSchool, keys: string[]) {
  return db.fee_structures.findMany({
    where: {
      tenant_id: school.tenantId,
      AND: [
        { OR: [{ id: { in: keys } }, { lineage_id: { in: keys } }] },
        school.organizationId
          ? {
              OR: [
                { organization_id: school.organizationId },
                { organization_id: null },
              ],
            }
          : {},
      ],
    },
    select: {
      id: true,
      name: true,
      lineage_id: true,
      category: true,
      grade_level_id: true,
      currency: true,
      billing_frequency: true,
    },
    take: CHAIN_ROWS + 1,
  });
}

async function itemsAt(db: Db, school: FeeSchool, keys: string[]) {
  return db.finance_fee_items.findMany({
    where: {
      tenant_id: school.tenantId,
      ...(school.organizationId
        ? { organization_id: school.organizationId }
        : {}),
      OR: [{ item_key: { in: keys } }, { lineage_id: { in: keys } }],
    },
    select: {
      id: true,
      name: true,
      item_key: true,
      lineage_id: true,
      category: true,
      cohort_grade_level_id: true,
      currency: true,
      term_id: true,
    },
    take: CHAIN_ROWS + 1,
  });
}

/**
 * The components reached from the seeds. `refs` is keyed by row id (a fee
 * structure, or one version of an item); `find` answers the component of a
 * structure id or item key.
 */
export async function loadFeeComponents(
  db: Db,
  school: FeeSchool,
  seeds: { keys?: string[]; itemIds?: string[] },
) {
  const refs = new Map<string, FeeNode>();
  const { find, join } = groups();
  const chosen = seeds.itemIds?.length
    ? await db.finance_fee_items.findMany({
        where: {
          id: { in: seeds.itemIds },
          tenant_id: school.tenantId,
          ...(school.organizationId
            ? { organization_id: school.organizationId }
            : {}),
        },
        select: { item_key: true },
        take: seeds.itemIds.length,
      })
    : [];
  let frontier = [
    ...new Set([...(seeds.keys ?? []), ...chosen.map((row) => row.item_key)]),
  ];
  const seen = new Set(frontier);
  for (let depth = 0; frontier.length; depth++) {
    if (depth === DEPTH) throw new Error('Fee replacement chain is too long');
    const structures = await structuresAt(db, school, frontier);
    const items = await itemsAt(db, school, frontier);
    if (structures.length > CHAIN_ROWS || items.length > CHAIN_ROWS) {
      throw new Error('Fee lineage is too large');
    }
    const next: string[] = [];
    const reach = (key: string, lineage: string | null) => {
      if (lineage) join(key, lineage);
      for (const found of [key, lineage]) {
        if (found && !seen.has(found)) {
          seen.add(found);
          next.push(found);
        }
      }
    };
    for (const row of structures) {
      refs.set(row.id, {
        key: row.id,
        kind: 'structure',
        name: row.name,
        category: kindOf(row.category ?? ''),
        grade: row.grade_level_id ?? null,
        currency: row.currency ?? null,
        termBound: false,
        perTerm:
          !!row.billing_frequency &&
          billingPeriod(row.billing_frequency) === 'TERM',
      });
      reach(row.id, row.lineage_id);
    }
    for (const row of items) {
      refs.set(row.id, {
        key: row.item_key,
        kind: 'item',
        name: row.name,
        category: kindOf(row.category ?? ''),
        grade: row.cohort_grade_level_id ?? null,
        currency: row.currency ?? null,
        termBound: !!row.term_id,
        perTerm: !!row.term_id,
      });
      reach(row.item_key, row.lineage_id);
    }
    frontier = next;
  }
  return { refs, find };
}

export interface FeeScope {
  category: string;
  grade: string | null;
  currency: string | null;
}

/** The same category, and grades that one learner can be in. */
export const mayBeSameFee = (
  a: Pick<FeeScope, 'category' | 'grade'>,
  b: Pick<FeeScope, 'category' | 'grade'>,
) =>
  kindOf(a.category) === kindOf(b.category) &&
  (!a.grade || !b.grade || a.grade === b.grade);

/** A structure without a currency of its own takes any. */
export const sameCurrency = (a: string | null, b: string | null) =>
  !a || !b || a === b;
