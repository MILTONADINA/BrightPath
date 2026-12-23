import { BadRequestException } from '@nestjs/common';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Cross-tenant FK guard for backup restore.
 *
 * buildRestoreRow forces tenant_id but PRESERVES the allowlisted FK columns
 * from the (attacker-controllable) backup row. Where a DB FK exists at all it
 * only checks the id exists SOMEWHERE — NOT that it belongs to the forced
 * tenant — and departments.school_id/organization_id have no DB FK at all, so a
 * crafted backup could graft a restored department/term onto ANOTHER tenant's
 * organization / head of department / academic_year. This validates every such
 * FK value against the caller's tenant before the createMany, rejecting the
 * whole restore if any id is foreign.
 */

// Minimal shape of the Prisma (transaction) client accessors we touch.
type FindManyModel = {
  findMany: (args: {
    where: { id: { in: string[] }; tenant_id: string };
    select: { id: true };
    take: number;
  }) => Promise<{ id: string }[]>;
};
type RestoreTx = Record<string, FindManyModel>;

// table -> (FK column -> parent model name), for the FK columns each restore
// table legitimately carries (see RESTORE_COLUMN_ALLOWLIST).
//
// departments.school_id is the LEGACY ALIAS of organization_id, not a schools
// reference. schema.prisma declares no relation on it, no
// departments_school_id_fkey exists in any migration, the compatibility
// migration 20260728084000 backfills `departments.school_id = organization_id`,
// DepartmentsService dual-writes `organization_id: data.school_id`, and
// assertDepartmentFksInTenant validates it against `prisma.organizations`.
// Validating it against `schools` therefore rejected every legitimate
// department backup with 400 while accepting an in-tenant schools.id that the
// rest of the codebase then reads as an organizations.id.
const FK_PARENTS: Record<string, Record<string, string>> = {
  departments: {
    school_id: 'organizations',
    organization_id: 'organizations',
    head_of_department_id: 'staff',
  },
  terms: {
    academic_year_id: 'academic_years',
  },
};

// Columns that are two names for the SAME value. A restore that supplies both
// must supply them consistently, or the row lands with school_id and
// organization_id pointing at different organizations.
const ALIAS_COLUMNS: Record<string, readonly [string, string][]> = {
  departments: [['school_id', 'organization_id']],
};

function assertAliasesAgree(
  table: string,
  rows: Record<string, unknown>[],
): void {
  for (const [left, right] of ALIAS_COLUMNS[table] ?? []) {
    for (const row of rows) {
      const a = row[left];
      const b = row[right];
      if (typeof a === 'string' && typeof b === 'string' && a !== b) {
        throw new BadRequestException(
          `Restore rejected: ${table}.${left} and ${table}.${right} are the ` +
            'same organization under two names but carry different values',
        );
      }
    }
  }
}

async function assertColumnInTenant(
  tx: RestoreTx,
  parentModel: string,
  ids: string[],
  tenantId: string,
): Promise<void> {
  const distinct = [...new Set(ids)];
  if (distinct.length === 0) return;
  // "" names no record, so it must not slip past the ownership lookup.
  if (distinct.some((id) => id.trim() === '')) {
    throw new BadRequestException(
      `Restore rejected: a referenced ${parentModel} record does not belong to your tenant`,
    );
  }
  const found = await tx[parentModel].findMany({
    where: { id: { in: distinct }, tenant_id: tenantId },
    select: { id: true },
    take: distinct.length,
  });
  if (found.length !== distinct.length) {
    throw new BadRequestException(
      `Restore rejected: a referenced ${parentModel} record does not belong to your tenant`,
    );
  }
}

export async function assertRestoreFksInTenant(
  tx: RestoreTx,
  table: string,
  rows: Record<string, unknown>[],
  tenantId: string,
): Promise<void> {
  requireTenantId(tenantId);
  const columns = FK_PARENTS[table];
  if (!columns) return;
  assertAliasesAgree(table, rows);
  for (const [column, parentModel] of Object.entries(columns)) {
    const ids = rows
      .map((r) => r[column])
      .filter((v): v is string => typeof v === 'string');
    await assertColumnInTenant(tx, parentModel, ids, tenantId);
  }
}
