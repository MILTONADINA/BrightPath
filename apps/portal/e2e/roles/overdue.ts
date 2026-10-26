import { q, requireUuid } from '../seed/sql-literal';

/**
 * GET /finance/overdue-fees answers two aggregates, no ids, so a marker search
 * cannot show a leak. The expectation is computed from the database instead:
 * the outstanding (pending/partial/overdue, see backend invoice-status.ts),
 * past-due invoices of the CALLER'S OWN school only. A tenant-wide or
 * cross-tenant aggregate would be larger.
 */
export function ownOverdueSql(tenantId: string, orgId: string): string {
  const tenant = q(requireUuid('tenant id', tenantId));
  // The backend compares with the start of the TENANT-LOCAL day (startOfTenantLocalDay, tenants.timezone,
  // UTC when invalid), not the database server's current_date, so around midnight the two differ.
  return `select count(*), coalesce(sum(total_amount - coalesce(amount_paid, 0)), 0)::numeric(14,2) from invoices
    where tenant_id = ${tenant} and organization_id = ${q(requireUuid('organization id', orgId))}
    and deleted_at is null and status in ('pending', 'partial', 'overdue')
    and due_date < (now() at time zone coalesce((select timezone from tenants where id = ${tenant}), 'UTC'))::date`;
}

export type OverdueAggregate = { count: number; total: number };

/** The `data` of the overdue-fees answer, or undefined when the body is not that shape. */
export function parseOverdue(text: string): OverdueAggregate | undefined {
  try {
    const data = (JSON.parse(text) as { data?: { count?: unknown; total?: unknown } }).data;
    const total = Number(data?.total);
    return typeof data?.count === 'number' && Number.isFinite(total) ? { count: data.count, total } : undefined;
  } catch {
    return undefined;
  }
}

/** Database row of ownOverdueSql as the same shape. */
export function overdueFromRow(row: string[] | undefined): OverdueAggregate {
  const count = Number(row?.[0]);
  const total = Number(row?.[1]);
  if (!Number.isInteger(count) || !Number.isFinite(total)) throw new Error('overdue expectation row is malformed');
  return { count, total };
}
