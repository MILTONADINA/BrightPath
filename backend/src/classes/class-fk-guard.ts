import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R18-01: validate the client-supplied FKs on a `classes` write
 * (`class_teacher_id` → staff, `academic_year_id` → academic_years,
 * `grade_level_id` → grade_levels, `organization_id` → organizations) belong to
 * the caller's tenant BEFORE the row is written.
 *
 * Prisma runs with the DB role that BYPASSES RLS and the DB FK constraint only
 * requires the referenced row to exist in SOME tenant. Without this guard a
 * tenant-A ADMIN could POST/PATCH a class whose `class_teacher_id` points at
 * another tenant's staff member — the row is stamped tenant_id=A but references
 * foreign staff. ClassesService.findAll / findOne then join that staff row via
 * CLASS_WITH_TEACHER_INCLUDE with NO tenant predicate on the join. The staff
 * projection is now PII-clamped (id/staff_number/designation/full_name only —
 * never salary/national_id/bank/etc.), but even those identity fields belong to
 * another tenant and must not leak, so this FK guard remains required. Mirrors
 * assertDepartmentFksInTenant (R15-02) and the activities-sports coach_id guard
 * (R11). A null/undefined value clears the field and is allowed.
 *
 * Lives in its own file so ClassesService stays under the backend god-file
 * line limit.
 */
export interface ClassFkInput {
  class_teacher_id?: string | null;
  academic_year_id?: string | null;
  grade_level_id?: string | null;
  organization_id?: string | null;
}

export async function assertClassFksInTenant(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  fks: ClassFkInput,
): Promise<void> {
  const checks: Promise<void>[] = [];
  const requireRow = (found: Promise<{ id: string } | null>, message: string) =>
    checks.push(
      found.then((row) => {
        if (!row) throw new NotFoundException(message);
      }),
    );

  if (fks.class_teacher_id)
    requireRow(
      prisma.staff.findFirst({
        where: {
          id: fks.class_teacher_id,
          tenant_id: tenantId,
          organization_id: organizationId,
          deleted_at: null,
        },
        select: { id: true },
      }),
      'Class teacher not found',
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
          OR: [{ organization_id: organizationId }, { organization_id: null }],
        },
        select: { id: true },
      }),
      'Grade level not found',
    );
  if (fks.organization_id)
    requireRow(
      prisma.organizations.findFirst({
        where: { id: fks.organization_id, tenant_id: tenantId },
        select: { id: true },
      }),
      'Organization not found',
    );

  await Promise.all(checks);
}
