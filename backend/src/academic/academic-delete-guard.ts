import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R9-10-sib cascade guard for academic parent deletes (courses, programs).
 *
 * Neither `courses` nor `programs` has a deleted_at column (hard-delete only),
 * and several of their child FKs are onDelete: Cascade — most critically
 * student_course_enrollments / student_program_enrollments, which carry real
 * student academic state (grade, credits_earned, GPA, registration_number).
 * A bare deleteMany on the parent would silently cascade-wipe every dependent
 * row. Mirrors terms.service.remove (R9-10): count tenant-scoped dependents and
 * block the delete with a 409 when any exist, so the caller must
 * remove/archive them first.
 *
 * Extracted as a typedef-DI helper to keep courses/programs service files under
 * the 200-line backend-service god-file limit.
 */
function reject(label: string, total: number, dependents: string): never {
  throw new ConflictException(
    `Cannot delete ${label}: ${total} dependent record(s) (${dependents}) ` +
      `reference it. Remove or archive those first.`,
  );
}

/**
 * Block a course hard-delete when tenant-scoped Cascade dependents exist:
 * student_course_enrollments (grade/credits), course_offerings, lms_assignments.
 */
export async function assertNoCourseDependents(
  prisma: PrismaService,
  courseId: string,
  tenantId: string,
): Promise<void> {
  const where = { course_id: courseId, tenant_id: tenantId };
  const [enrollments, offerings, assignments] = await Promise.all([
    prisma.student_course_enrollments.count({ where }),
    prisma.course_offerings.count({ where }),
    prisma.lms_assignments.count({ where }),
  ]);
  const total = enrollments + offerings + assignments;
  if (total > 0) {
    reject('course', total, 'student enrollments, offerings or assignments');
  }
}

/**
 * Block a program hard-delete when real tenant-scoped Cascade dependents exist:
 * student_program_enrollments (GPA/registration — itself a cascade parent of
 * competency_assessments / research_projects) and competency_units. The pure
 * program_courses join table is intentionally NOT a blocker — it carries no
 * tenant-owned data and is meaningless once the program is gone.
 */
export async function assertNoProgramDependents(
  prisma: PrismaService,
  programId: string,
  tenantId: string,
): Promise<void> {
  const where = { program_id: programId, tenant_id: tenantId };
  const [enrollments, units] = await Promise.all([
    prisma.student_program_enrollments.count({ where }),
    prisma.competency_units.count({ where }),
  ]);
  const total = enrollments + units;
  if (total > 0) {
    reject('program', total, 'student enrollments or competency units');
  }
}
