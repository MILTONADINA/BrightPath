import { Prisma } from '@prisma/client';
import { billingPeriod } from './fee-billing-period.helper';
import { loadFeeComponents } from './fee-component.helper';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import { usableFeeItemsWhere } from './fee-policy-items.helper';
import {
  snapshotFeeLines,
  snapshotItemLines,
  type FeePolicyLine,
} from './fee-policy-publish.helper';
import { usableFeeStructuresWhere } from './fee-policy-scope.helper';
import type { FeePolicyDraftShape } from './fee-policy-validation.helper';

/**
 * features/feature-19 FR-015.b: the ONE builder of a draft's fee lines, used by
 * the preview an approver reads and by publication. A referenced fee that
 * cannot be resolved is named, never dropped silently.
 */

type LineReader = Pick<
  Prisma.TransactionClient,
  'fee_structures' | 'finance_fee_items' | 'invoice_items'
>;

export type DraftForLines = FeePolicyDraftShape & {
  id: string;
  organization_id: string | null;
  academic_year_id: string;
};

export interface DraftLines {
  lines: FeePolicyLine[];
  /** Names of referenced fees that cannot be frozen; no identifiers. */
  missing: string[];
  items: Array<{ term_id: string | null }>;
}

/** Drafts that resolve their fees under the same predicates are read together. */
const scopeKey = (draft: DraftForLines) =>
  JSON.stringify([
    draft.organization_id,
    draft.academic_year_id,
    draft.currency,
    draft.cohort_all_grades,
    draft.cohort_grade_level_id,
  ]);

const distinct = (ids: readonly string[]) => [...new Set(ids)].sort();

/**
 * features/feature-19 FR-019.h: a yearly fee whose component holds a per-term
 * fee already billed this year would bill nothing for the rest of the year.
 */
async function billedPerTermBefore(
  db: LineReader,
  tenantId: string,
  draft: DraftForLines,
  { refs, find }: Awaited<ReturnType<typeof loadFeeComponents>>,
  yearly: Array<{ name: string; key: string }>,
): Promise<string[]> {
  const refused: string[] = [];
  for (const fee of yearly) {
    const before = [...refs].filter(
      ([, old]) =>
        old.perTerm && old.key !== fee.key && find(old.key) === find(fee.key),
    );
    if (before.length === 0 || !draft.organization_id) continue;
    const ids = before.map(([id]) => id);
    const billed = await db.invoice_items.findFirst({
      where: {
        tenant_id: tenantId,
        OR: [
          { fee_structure_id: { in: ids } },
          { source_fee_item_id: { in: ids } },
        ],
        invoices: {
          is: {
            tenant_id: tenantId,
            organization_id: draft.organization_id,
            academic_year_id: draft.academic_year_id,
            deleted_at: null,
            status: { notIn: TERMINAL_CREDIT_STATUSES },
          },
        },
      },
      select: { id: true },
    });
    if (billed) {
      refused.push(
        `${fee.name} (replaces '${before[0][1].name}', already billed per term this year, so nothing would be billed for the rest of the year: keep the per-term fee this year and use the yearly one from next year)`,
      );
    }
  }
  return refused;
}

/**
 * Names of unresolved fees. `find` carries the school predicate, so another
 * school's fee is reported without its name.
 */
async function namesOf(
  find: (ids: string[]) => Promise<Array<{ id: string; name: string }>>,
  ids: readonly string[],
  unnamed: string,
): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await find([...ids]);
  const byId = new Map(rows.map((row) => [row.id, row.name]));
  return ids.map((id) => byId.get(id) ?? unnamed);
}

async function readGroup(
  db: LineReader,
  tenantId: string,
  drafts: readonly DraftForLines[],
  out: Map<string, DraftLines>,
) {
  const [first] = drafts;
  const structureIds = distinct(
    drafts.flatMap((draft) => draft.fee_structure_ids),
  );
  const itemIds = distinct(drafts.flatMap((draft) => draft.fee_item_ids));
  const structures = structureIds.length
    ? await db.fee_structures.findMany({
        where: usableFeeStructuresWhere(tenantId, {
          ...first,
          fee_structure_ids: structureIds,
        }),
        select: {
          id: true,
          name: true,
          category: true,
          amount: true,
          billing_frequency: true,
          lineage_id: true,
        },
        orderBy: { id: 'asc' },
        take: structureIds.length,
      })
    : [];
  const itemWhere = usableFeeItemsWhere(tenantId, first, {
    ...first,
    fee_item_ids: itemIds,
  });
  const items =
    itemIds.length && itemWhere
      ? await db.finance_fee_items.findMany({
          where: itemWhere,
          select: {
            id: true,
            name: true,
            category: true,
            amount: true,
            term_id: true,
            item_key: true,
            lineage_id: true,
          },
          orderBy: { id: 'asc' },
          take: itemIds.length,
        })
      : [];
  for (const draft of drafts) {
    const wantedStructures = distinct(draft.fee_structure_ids);
    const wantedItems = distinct(draft.fee_item_ids);
    const own = structures.filter((fee) => wantedStructures.includes(fee.id));
    const chosen = items.filter((item) => wantedItems.includes(item.id));
    // FR-019.a: a frequency no batch can bill is named, never frozen.
    const billable = own.filter(
      (fee) => billingPeriod(fee.billing_frequency) !== 'UNSUPPORTED',
    );
    // FR-019.a: two fees of one lineage, of either kind, are one fee.
    const named = [...billable, ...chosen];
    const keys = [
      ...billable.map((fee) => fee.id),
      ...chosen.map((item) => item.item_key),
    ];
    const components = await loadFeeComponents(
      db,
      { tenantId, organizationId: draft.organization_id },
      { keys },
    );
    const lineages = keys.map(components.find);
    const doubled = named.filter(
      (fee, at) => lineages.indexOf(lineages[at]) !== at,
    );
    const missing = [
      ...doubled.map(
        (fee) =>
          `${fee.name} (replaces another fee listed). The two count as one fee: keep only one of them in this version, and to charge different amounts by grade do it with next year's fees`,
      ),
      ...(await billedPerTermBefore(db, tenantId, draft, components, [
        ...billable
          .filter((fee) => billingPeriod(fee.billing_frequency) !== 'TERM')
          .map((fee) => ({ name: fee.name, key: fee.id })),
        ...chosen
          .filter((item) => !item.term_id)
          .map((item) => ({ name: item.name, key: item.item_key })),
      ])),
      ...own
        .filter((fee) => !billable.includes(fee))
        .map((fee) => `${fee.name} (${fee.billing_frequency})`),
      ...(await namesOf(
        (ids) =>
          db.fee_structures.findMany({
            where: {
              id: { in: ids },
              tenant_id: tenantId,
              OR: [
                { organization_id: draft.organization_id },
                { organization_id: null },
              ],
            },
            select: { id: true, name: true },
            take: ids.length,
          }),
        wantedStructures.filter((id) => !own.some((fee) => fee.id === id)),
        'an unavailable fee structure',
      )),
      // An item always belongs to one school; a draft without one has no items.
      ...(await namesOf(
        async (ids) =>
          draft.organization_id
            ? db.finance_fee_items.findMany({
                where: {
                  id: { in: ids },
                  tenant_id: tenantId,
                  organization_id: draft.organization_id,
                },
                select: { id: true, name: true },
                take: ids.length,
              })
            : [],
        wantedItems.filter((id) => !chosen.some((item) => item.id === id)),
        'an unavailable fee item',
      )),
    ];
    out.set(draft.id, {
      lines: [...snapshotFeeLines(billable), ...snapshotItemLines(chosen)],
      missing,
      items: chosen,
    });
  }
}

export async function resolveDraftLines(
  db: LineReader,
  tenantId: string,
  drafts: readonly DraftForLines[],
): Promise<Map<string, DraftLines>> {
  const groups = new Map<string, DraftForLines[]>();
  for (const draft of drafts) {
    const key = scopeKey(draft);
    groups.set(key, [...(groups.get(key) ?? []), draft]);
  }
  const out = new Map<string, DraftLines>();
  for (const group of groups.values()) {
    await readGroup(db, tenantId, group, out);
  }
  return out;
}

/**
 * Adds the preview to every draft row of a read. A published row is returned as
 * stored: its lines are what was frozen.
 */
export async function withDraftPreview<
  T extends DraftForLines & { status: string; lines: Prisma.JsonValue },
>(db: LineReader, tenantId: string, rows: T[]) {
  const resolved = await resolveDraftLines(
    db,
    tenantId,
    rows.filter((row) => row.status === 'draft'),
  );
  return rows.map((row) => {
    const preview = resolved.get(row.id);
    if (!preview) return row;
    return {
      ...row,
      lines: preview.lines,
      preview_incomplete: preview.missing.length > 0,
      missing_fees: preview.missing,
    };
  });
}
