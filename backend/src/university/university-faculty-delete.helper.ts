import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';

/**
 * Faculty delete: `academic_departments.faculty_id` REFERENCES faculties(id)
 * ON DELETE CASCADE (schema.prisma `onDelete: Cascade`, and the live constraint
 * in 20260117000000_baseline.sql:10746). The previous shape read the child list
 * and deleted in two separate statements:
 *
 *   const faculty = await prisma.faculties.findFirst({ include: { academic_departments: { take: 1 } } });
 *   if (faculty.academic_departments.length > 0) throw new ConflictException(...);
 *   await prisma.faculties.deleteMany({ where: { id, tenant_id } });
 *
 * A department created between the read and the delete is not seen by the guard
 * and is then cascade-erased — together with everything cascading off it
 * (academic_programs, university_courses …). Both requests report success.
 *
 * Holding SELECT ... FOR UPDATE on the faculty across BOTH statements closes the
 * window: PostgreSQL takes a key-share lock on the parent for the child's FK
 * insert, so the inserting transaction either commits before the guard reads
 * (→ ConflictException, nothing deleted) or blocks until the delete commits
 * (→ its FK target is gone, the insert fails).
 *
 * Living in a helper also keeps university-faculty.service.ts under the 200-line
 * backend service cap.
 */
export function deleteFacultyLocked(
  prisma: PrismaService,
  tenantId: string,
  id: string,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'faculties',
    id,
    tenantId,
    () => new NotFoundException(`Faculty with ID ${id} not found`),
    async (tx) => {
      // Deliberately keyed on faculty_id alone, exactly like the relation-based
      // `include` it replaces: a department row whose tenant_id drifted from its
      // faculty's would still be cascade-erased, so it must still block.
      const child = await tx.academic_departments.findFirst({
        where: { faculty_id: id },
        select: { id: true },
      });
      if (child) {
        throw new ConflictException(
          'Cannot delete faculty with associated departments. Remove departments first.',
        );
      }
      await tx.faculties.deleteMany({ where: { id, tenant_id: tenantId } });
      return { success: true, message: 'Faculty deleted successfully' };
    },
  );
}
