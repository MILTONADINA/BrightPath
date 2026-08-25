import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type FeeStructureFkReader = Pick<
  Prisma.TransactionClient,
  'academic_years' | 'grade_levels'
>;

/**
 * R41-03: validate the client-supplied FKs on a `fee_structures` write
 * (`academic_year_id` → academic_years, `grade_level_id` → grade_levels)
 * belong to the caller's tenant BEFORE the row is created/updated.
 *
 * Prisma runs with the DB role that BYPASSES RLS and the DB FK constraint only
 * requires the referenced row to exist in SOME tenant. Without this guard a
 * tenant-A ADMIN could POST/PATCH a fee structure whose `academic_year_id`
 * (or `grade_level_id`) points at another tenant's row — the structure is
 * stamped tenant_id=A but references a foreign academic year / grade level.
 * FeeStructuresService.findAll / findOne then eagerly `include: { grade_levels:
 * true }` with NO tenant predicate on that join, leaking the foreign tenant's
 * grade-level `name` (VarChar(100)) back to tenant A on every list/detail read,
 * and corrupting the billing config. Mirrors assertAssetFksInTenant (R21-01)
 * and assertClassFksInTenant (R18-01). A null/undefined grade_level_id is
 * allowed (the fee applies to all grades).
 *
 * Lives in its own file so FeeStructuresService stays under the backend
 * god-file line limit.
 */
export interface FeeStructureFkInput {
  academic_year_id?: string | null;
  grade_level_id?: string | null;
}

export async function assertFeeStructureFksInTenant(
  prisma: FeeStructureFkReader,
  tenantId: string,
  fks: FeeStructureFkInput,
  organizationId?: string | null,
): Promise<void> {
  const checks: Promise<void>[] = [];
  const requireRow = (found: Promise<{ id: string } | null>, message: string) =>
    checks.push(
      found.then((row) => {
        if (!row) throw new NotFoundException(message);
      }),
    );

  if (fks.academic_year_id)
    requireRow(
      prisma.academic_years.findFirst({
        where: { id: fks.academic_year_id, tenant_id: tenantId },
        select: { id: true },
      }),
      'Academic year not found',
    );
  if (fks.grade_level_id)
    requireRow(
      prisma.grade_levels.findFirst({
        where: {
          id: fks.grade_level_id,
          tenant_id: tenantId,
          ...(organizationId !== undefined
            ? { organization_id: organizationId }
            : {}),
        },
        select: { id: true },
      }),
      'Grade level not found',
    );

  await Promise.all(checks);
}
