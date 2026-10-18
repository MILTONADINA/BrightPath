import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Prisma delegate surface this guard needs — satisfied by both the service and a tx. */
type DepartmentGuardClient = Pick<
  PrismaService,
  'staff_departments' | 'hod_assignments' | 'department_delegations'
>;

/**
 * R11-07 cascade guard for department hard-deletes.
 *
 * The `departments` model has no deleted_at column (it carries an `is_active`
 * flag instead). Three of its child FKs are onDelete: Cascade:
 *   hod_assignments.department_id        -> departments.id (Cascade)
 *   staff_departments.department_id      -> departments.id (Cascade)
 *   department_delegations.department_id -> departments.id (Cascade)
 * A bare deleteMany on the department row therefore silently cascade-wipes
 * every HOD appointment, every staff-to-department membership (the
 * staff_departments join carries join/left_at history) and every delegation —
 * org-structure state that is not recoverable. The service's own getStats()
 * already counts exactly these dependents but remove() never consulted them.
 *
 * Mirrors academic-delete-guard (R9-10) / alumni-delete-guard (R10-08): count
 * tenant-scoped dependents and block the delete with a 409 when any exist, so
 * the caller must reassign/close them first (or set the department inactive via
 * is_active=false instead). Only ACTIVE staff memberships (left_at IS NULL)
 * block — staff who have already left the department are closed history that
 * may be purged with it.
 *
 * Extracted as a typedef-DI helper to keep departments.service.ts under the
 * 200-line backend-service god-file limit.
 */
/**
 * Accepts a TransactionClient as well as PrismaService: the caller runs this
 * inside deleteParentWithLockedGuard, and a guard that reads outside that
 * transaction cannot see the lock it depends on.
 */
export async function assertNoDepartmentDependents(
  prisma: DepartmentGuardClient,
  departmentId: string,
  tenantId: string,
): Promise<void> {
  const where = { department_id: departmentId, tenant_id: tenantId };
  const [activeStaff, hodAssignments, delegations] = await Promise.all([
    prisma.staff_departments.count({ where: { ...where, left_at: null } }),
    prisma.hod_assignments.count({ where }),
    prisma.department_delegations.count({ where }),
  ]);

  const total = activeStaff + hodAssignments + delegations;
  if (total > 0) {
    throw new ConflictException(
      `Cannot delete department: ${activeStaff} active staff membership(s), ` +
        `${hodAssignments} HOD assignment(s) and ${delegations} delegation(s) ` +
        `reference it. Reassign or close those first, or set the department ` +
        `inactive instead of deleting it.`,
    );
  }
}
