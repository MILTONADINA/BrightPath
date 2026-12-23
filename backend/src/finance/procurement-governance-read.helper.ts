import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationIdScopeSql } from './finance-organization-scope.helper';
import { procurementOrganizationWhere } from './procurement-organization-scope.helper';
import type { ProcurementDb } from './procurement-governance-store.helper';
import type { ProcurementKind } from './procurement-governance-contract.helper';

/**
 * Feature 19 FR-033: each governed record's latest version in force at `at`.
 * Drafts live in another table; a future version waits; a withdrawn record is
 * dropped after selection, so no earlier version comes back.
 */
export interface InForceRecord {
  record_id: string;
  organization_id: string;
  content: Record<string, unknown>;
  currency: string | null;
  total_amount: string | null;
}

const CEILING = 10_000;

const tableNotApplied = (error: unknown): boolean =>
  error instanceof Error &&
  /finance_procurement_versions"? does not exist/.test(error.message);

export async function governedInForce(
  db: ProcurementDb,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  kind: ProcurementKind,
  at: Date = new Date(),
  includeWithdrawn = false,
): Promise<InForceRecord[]> {
  procurementOrganizationWhere(scope); // refuses an absent scope
  const query = Prisma.sql`
    SELECT record_id, organization_id, content, currency, total_amount
    FROM (
      SELECT DISTINCT ON (record_id) record_id, organization_id, event_kind,
             content, currency, total_amount::text AS total_amount
      FROM public.finance_procurement_versions
      WHERE tenant_id = ${tenantId}::uuid AND kind = ${kind}
        AND effective_from <= ${at}
        ${organizationIdScopeSql(Prisma.sql`organization_id`, scope)}
      ORDER BY record_id, version DESC
    ) AS latest
    ${includeWithdrawn ? Prisma.empty : Prisma.sql`WHERE event_kind = 'PUBLISH'`}
    ORDER BY record_id LIMIT ${CEILING + 1}`;
  let rows: InForceRecord[];
  try {
    rows = await db.$queryRaw<InForceRecord[]>(query);
  } catch (error: unknown) {
    // As procurement-applied-schema.helper.ts: the backend may run before the
    // migration does, and then nothing can be published or in force.
    if (!tableNotApplied(error)) throw error;
    rows = [];
  }
  // A row without a record is not a governed record (never counted as one).
  const found = rows.filter((row) => Boolean(row.record_id && row.content));
  if (found.length > CEILING)
    throw new Error('Governed procurement records exceed the read ceiling');
  return found;
}

const optional = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

export function presentGovernedSupplier(tenantId: string, row: InForceRecord) {
  return {
    id: row.record_id,
    tenant_id: tenantId,
    organization_id: row.organization_id,
    name: String(row.content.name),
    category: optional(row.content.category),
    contact_email: optional(row.content.contact_email),
    contact_phone: optional(row.content.contact_phone),
    rating: null,
    is_active: true,
  };
}

/** Orders in force, naming their supplier from either store. */
export async function governedOrderRows(
  db: ProcurementDb,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  legacyNames: (ids: string[]) => Promise<Map<string, string>>,
  at: Date = new Date(),
) {
  const orders = await governedInForce(
    db,
    tenantId,
    scope,
    'PURCHASE_ORDER',
    at,
  );
  if (!orders.length) return [];
  // An order keeps the name of a supplier that has since been withdrawn.
  const suppliers = await governedInForce(
    db,
    tenantId,
    scope,
    'SUPPLIER',
    at,
    true,
  );
  const names = new Map(
    suppliers.map((row) => [row.record_id, String(row.content.name)]),
  );
  const missing = [
    ...new Set(orders.map((row) => String(row.content.supplier_id))),
  ].filter((id) => !names.has(id));
  if (missing.length)
    for (const [id, name] of await legacyNames(missing)) names.set(id, name);
  return orders.map((row) => {
    const supplierId = String(row.content.supplier_id);
    const delivery = optional(row.content.expected_delivery);
    return {
      id: row.record_id,
      tenant_id: tenantId,
      organization_id: row.organization_id,
      po_number: String(row.content.po_number),
      supplier_id: supplierId,
      total_amount: new Prisma.Decimal(row.total_amount as string).toFixed(2),
      currency: row.currency,
      status: 'approved',
      order_date: new Date(`${String(row.content.order_date)}T00:00:00.000Z`),
      expected_delivery: delivery
        ? new Date(`${delivery}T00:00:00.000Z`)
        : null,
      suppliers: { name: names.get(supplierId) ?? null },
    };
  });
}

/** Adds in-force order totals to each currency's bucket, in exact decimals. */
export function addGovernedSpend(
  buckets: Array<{ currency: string; amount: string }>,
  orders: InForceRecord[],
  monthStart: Date,
  nextMonthStart: Date,
): Array<{ currency: string; amount: string }> {
  const sums = new Map(
    buckets.map((b) => [b.currency, new Prisma.Decimal(b.amount)]),
  );
  let added = false;
  for (const order of orders) {
    const day = new Date(`${String(order.content.order_date)}T00:00:00.000Z`);
    if (day < monthStart || day >= nextMonthStart) continue;
    const currency = order.currency as string;
    sums.set(
      currency,
      (sums.get(currency) ?? new Prisma.Decimal(0)).plus(
        order.total_amount as string,
      ),
    );
    added = true;
  }
  if (!added) return buckets;
  return [...sums]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, sum]) => ({ currency, amount: sum.toFixed(2) }));
}
