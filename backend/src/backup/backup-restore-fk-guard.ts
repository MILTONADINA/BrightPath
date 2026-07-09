import { BadRequestException } from '@nestjs/common';

/**
 * Cross-tenant FK guard for backup restore.
 *
 * buildRestoreRow forces tenant_id but PRESERVES the allowlisted FK columns
 * from the (attacker-controllable) backup row. The DB FK on e.g.
 * departments.school_id only checks the id exists in schools SOMEWHERE — NOT
 * that it belongs to the forced tenant — so a crafted backup could graft a
 * restored department/term onto ANOTHER tenant's school / organization / head /
 * academic_year. This validates every such FK value against the caller's tenant
 * before the createMany, rejecting the whole restore if any id is foreign.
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
const FK_PARENTS: Record<string, Record<string, string>> = {
  departments: {
    school_id: 'schools',
    organization_id: 'organizations',
    head_of_department_id: 'staff',
  },
  terms: {
    academic_year_id: 'academic_years',
  },
};

async function assertColumnInTenant(
  tx: RestoreTx,
  parentModel: string,
  ids: string[],
  tenantId: string,
): Promise<void> {
  const distinct = [...new Set(ids)];
  if (distinct.length === 0) return;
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
  const columns = FK_PARENTS[table];
  if (!columns) return;
  for (const [column, parentModel] of Object.entries(columns)) {
    const ids = rows
      .map((r) => r[column])
      .filter((v): v is string => typeof v === 'string' && v.length > 0);
    await assertColumnInTenant(tx, parentModel, ids, tenantId);
  }
}
