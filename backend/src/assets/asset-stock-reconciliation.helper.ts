import { Prisma } from '@prisma/client';

/** Rows compared per page; every read is keyset-paginated and bounded. */
export const RECONCILE_PAGE_SIZE = 100;
/** Hard ceiling of items one run may compare before it reports incomplete. */
export const RECONCILE_MAX_ITEMS = 10_000;

export interface ProjectionRow {
  id: string;
  /** store_items.current_quantity as exact decimal text. */
  projection: string;
  /** Signed ON_HAND ledger sum as exact decimal text ('0' for no movements). */
  ledger: string;
}

export type MismatchDirection =
  'projection_above_ledger' | 'projection_below_ledger';

/**
 * FR-009: the projection must equal the signed ON_HAND ledger sum exactly.
 * Compared as decimals, never as floats, so 7.00 and 7 agree and 7.004 does not.
 */
export function compareProjection(
  row: ProjectionRow,
): MismatchDirection | null {
  const projection = new Prisma.Decimal(row.projection);
  const ledger = new Prisma.Decimal(row.ledger);
  if (projection.eq(ledger)) return null;
  return projection.gt(ledger)
    ? 'projection_above_ledger'
    : 'projection_below_ledger';
}

/**
 * FR-009/FR-011: rewrites one item's legacy `current_quantity` from the signed
 * ON_HAND ledger sum. This is the only writer of the column; callers run it in
 * the same transaction that appended the movement, after locking the item.
 * Predicated on tenant AND school leaf (Prisma bypasses RLS).
 */
export async function refreshStockProjection(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  itemId: string,
): Promise<void> {
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.store_items i
       SET current_quantity = (
             SELECT COALESCE(sum(m.quantity), 0)
               FROM public.stock_movements m
              WHERE m.tenant_id = ${tenantId}::uuid
                AND m.organization_id = ${organizationId}::uuid
                AND m.item_id = ${itemId}::uuid
                AND m.bucket = 'ON_HAND'
           ),
           updated_at = now()
     WHERE i.id = ${itemId}::uuid
       AND i.tenant_id = ${tenantId}::uuid
       AND i.organization_id = ${organizationId}::uuid
  `);
}

/**
 * One keyset page of (projection, ledger sum) pairs for one school leaf, or for
 * the tenant's school-less legacy items when `organizationId` is null (those
 * cannot hold a ledger, so their ledger sum is always zero).
 */
export async function readProjectionPage(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string | null,
  afterId: string | null,
): Promise<ProjectionRow[]> {
  const after = afterId
    ? Prisma.sql`AND i.id > ${afterId}::uuid`
    : Prisma.empty;
  if (organizationId === null) {
    return db.$queryRaw<ProjectionRow[]>(Prisma.sql`
      SELECT i.id, i.current_quantity::text AS projection, '0' AS ledger
        FROM public.store_items i
       WHERE i.tenant_id = ${tenantId}::uuid
         AND i.organization_id IS NULL
         ${after}
       ORDER BY i.id
       LIMIT ${RECONCILE_PAGE_SIZE}
    `);
  }
  return db.$queryRaw<ProjectionRow[]>(Prisma.sql`
    SELECT i.id,
           i.current_quantity::text AS projection,
           COALESCE((
             SELECT sum(m.quantity)
               FROM public.stock_movements m
              WHERE m.tenant_id = ${tenantId}::uuid
                AND m.organization_id = ${organizationId}::uuid
                AND m.item_id = i.id
                AND m.bucket = 'ON_HAND'
           ), 0)::text AS ledger
      FROM public.store_items i
     WHERE i.tenant_id = ${tenantId}::uuid
       AND i.organization_id = ${organizationId}::uuid
       ${after}
     ORDER BY i.id
     LIMIT ${RECONCILE_PAGE_SIZE}
  `);
}

export interface ReconcileScope {
  tenant_id: string;
  organization_id: string | null;
}

/**
 * Internal control-plane enumeration of the (tenant, school leaf) pairs that
 * hold store items, keyset-paginated. It returns scope keys only, never item
 * data; each pair is then reconciled with both predicates bound.
 */
export async function readReconcileScopes(
  db: Prisma.TransactionClient,
  after: ReconcileScope | null,
): Promise<ReconcileScope[]> {
  const afterSql = after
    ? Prisma.sql`WHERE (s.tenant_id, s.org_key) > (${after.tenant_id}::uuid, ${
        after.organization_id ?? '00000000-0000-0000-0000-000000000000'
      }::uuid)`
    : Prisma.empty;
  return db.$queryRaw<ReconcileScope[]>(Prisma.sql`
    SELECT s.tenant_id, s.organization_id
      FROM (
        SELECT DISTINCT i.tenant_id, i.organization_id,
               COALESCE(i.organization_id,
                        '00000000-0000-0000-0000-000000000000'::uuid) AS org_key
          FROM public.store_items i
      ) s
      ${afterSql}
     ORDER BY s.tenant_id, s.org_key
     LIMIT ${RECONCILE_PAGE_SIZE}
  `);
}

/** School-leaf scopes inside one tenant the caller may reconcile. */
export async function readTenantScopes(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationIds: string[] | null,
): Promise<ReconcileScope[]> {
  if (organizationIds !== null) {
    return organizationIds
      .slice(0, RECONCILE_PAGE_SIZE)
      .map((id) => ({ tenant_id: tenantId, organization_id: id }));
  }
  return db.$queryRaw<ReconcileScope[]>(Prisma.sql`
    SELECT DISTINCT i.tenant_id, i.organization_id
      FROM public.store_items i
     WHERE i.tenant_id = ${tenantId}::uuid
     ORDER BY i.organization_id NULLS FIRST
     LIMIT ${RECONCILE_PAGE_SIZE}
  `);
}
