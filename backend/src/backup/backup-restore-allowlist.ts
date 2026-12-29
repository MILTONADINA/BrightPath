import { requireTenantId } from '../common/require-tenant-id';

/**
 * Per-table column allowlists for backup restore (mass-assignment defence).
 *
 * A restore payload is attacker-controllable: any caller with ADMIN/PRINCIPAL
 * could craft a "backup" whose rows carry arbitrary columns. Spreading raw rows
 * (`...r`) into Prisma would let them set foreign keys that point into another
 * tenant, overwrite arbitrary primary keys, or smuggle unknown columns. We
 * therefore copy ONLY the scalar columns each table legitimately restores —
 * never relations, never columns we don't list — and tenant_id is ALWAYS forced
 * server-side by buildRestoreRow, never read from the row.
 *
 * `id`/timestamps are preserved so a backup round-trips. FK columns are NOT
 * tenant-composite at the DB level (e.g. departments.school_id → schools.id only
 * checks the id exists in SOME tenant), so restoreData additionally runs
 * assertRestoreFksInTenant (backup-restore-fk-guard) to reject any FK value that
 * points at another tenant's parent row.
 */
export const RESTORE_COLUMN_ALLOWLIST: Record<string, readonly string[]> = {
  departments: [
    'id',
    'school_id',
    'organization_id',
    'name',
    'code',
    'description',
    'head_of_department_id',
    'budget_allocated',
    'is_active',
    'created_at',
    'updated_at',
  ],
  academic_years: [
    'id',
    'name',
    'start_date',
    'end_date',
    'is_current',
    'status',
    'created_at',
    'updated_at',
  ],
  terms: [
    'id',
    'academic_year_id',
    'name',
    'number',
    'start_date',
    'end_date',
    'is_current',
    'created_at',
    'updated_at',
  ],
  subjects: [
    'id',
    'name',
    'code',
    'description',
    'category',
    'is_active',
    'created_at',
    'updated_at',
  ],
};

/**
 * Build a single create-row from a raw backup row: copy ONLY allowlisted columns
 * and FORCE tenant_id to the authenticated caller's tenant. Any column not on
 * the allowlist (including a client-supplied tenant_id) is dropped; tenant_id
 * always wins from the server-derived value.
 */
export function buildRestoreRow(
  table: string,
  raw: Record<string, unknown>,
  tenantId: string,
): Record<string, unknown> {
  requireTenantId(tenantId);
  const allowed = RESTORE_COLUMN_ALLOWLIST[table] ?? [];
  const row: Record<string, unknown> = {};
  for (const col of allowed) {
    if (Object.prototype.hasOwnProperty.call(raw, col)) {
      row[col] = raw[col];
    }
  }
  // Server-derived tenant: never trust the row. Set LAST so a client-supplied
  // tenant_id can never override it.
  row.tenant_id = tenantId;
  return row;
}
