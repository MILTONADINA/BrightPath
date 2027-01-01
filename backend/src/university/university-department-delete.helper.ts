import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@prisma/client';
import {
  lockDepartmentSchool,
  refusal,
  structureTransaction,
} from './university-structure-write.helper';

/**
 * Department delete — the exact twin of the faculty delete, one level down.
 *
 * BOTH children of a department are ON DELETE CASCADE in the LIVE contract, not
 * just in schema.prisma:
 *
 *   academic_programs.department_id     -> baseline.sql:10755  ON DELETE CASCADE
 *   university_courses.department_id    -> baseline.sql:13707  ON DELETE CASCADE
 *
 * and no migration in supabase/migrations/ alters either constraint, so the
 * unapplied-migration backlog does not change this. university_courses in turn
 * cascades to course_sections (baseline.sql:11436), so the blast radius of a
 * missed course is a whole section tree.
 *
 * The shape this replaces read the counts and deleted in separate statements:
 *
 *   const existing = await prisma.academic_departments.findFirst({ where: { id, tenant_id } });
 *   const [programCount, courseCount] = await Promise.all([
 *     prisma.academic_programs.count({ where: { department_id: id } }),
 *     prisma.university_courses.count({ where: { department_id: id } }),
 *   ]);
 *   if (programCount > 0 || courseCount > 0) throw new ConflictException(...);
 *   await prisma.academic_departments.deleteMany({ where: { id, tenant_id } });
 *
 * A program or course committed between the counts and the delete is not
 * counted, and the cascade then erases it. Both requests report success and the
 * newly created programme is gone with no error anywhere.
 *
 * Holding SELECT ... FOR UPDATE on the department across the counts AND the
 * delete closes the window: PostgreSQL takes a key-share lock on the FK target
 * when the child row is inserted, so the inserting transaction either commits
 * before the guard counts (-> ConflictException, nothing deleted) or blocks
 * until the delete commits (-> its FK target is gone, the insert fails).
 *
 * Living in a helper also keeps university-departments.service.ts under the
 * 200-line backend service cap; helpers are uncapped.
 */
export function deleteDepartmentLocked(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  /** Read behind the row lock: the schools where the caller may delete now. */
  liveSchools: (tx: Prisma.TransactionClient) => Promise<string[]>,
) {
  return structureTransaction(prisma, tenantId, async (tx) => {
    const school = await lockDepartmentSchool(tx, tenantId, id);
    if (!school) throw new NotFoundException('Department not found');
    const schools = await liveSchools(tx);
    const scope = {
      id,
      tenant_id: tenantId,
      faculties: { tenant_id: tenantId, organization_id: { in: schools } },
    };
    const department = await tx.academic_departments.findFirst({
      where: scope,
      select: { chair_id: true, deputy_chair_id: true },
    });
    if (!department) throw new NotFoundException('Department not found');
    if (department.chair_id || department.deputy_chair_id)
      throw new ConflictException(
        'A chair or deputy is still assigned to this department.',
      );
    // Deliberately keyed on department_id alone, exactly like the unlocked
    // counts this replaces: a child row whose tenant_id drifted from its
    // department's would still be cascade-erased, so it must still block.
    // Course version history (FR-025) is kept: its key is ON DELETE RESTRICT.
    const drafts = await tx.academic_programme_drafts.count({
      where: { tenant_id: tenantId, department_id: id },
    });
    if (drafts > 0)
      throw new ConflictException('This department has programme drafts.');
    const [programCount, courseCount, versionCount] = await Promise.all([
      tx.academic_programs.count({ where: { department_id: id } }),
      tx.university_courses.count({ where: { department_id: id } }),
      tx.university_course_versions.count({ where: { department_id: id } }),
    ]);
    if (programCount > 0 || courseCount > 0 || versionCount > 0) {
      const versions = versionCount
        ? ` Its course history (${versionCount} course versions) is kept, so it cannot be deleted.`
        : ' Remove them first.';
      throw new ConflictException(
        `Cannot delete department with ${programCount} programs and ${courseCount} courses.${versions}`,
      );
    }
    const removed = await tx.academic_departments.deleteMany({
      where: { ...scope, chair_id: null, deputy_chair_id: null },
    });
    if (removed.count !== 1)
      throw new NotFoundException('Department not found');
    return { success: true, message: 'Department deleted successfully' };
  }).catch((error: unknown) => {
    throw refusal(error);
  });
}
