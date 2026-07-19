import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

const ROSTER_SELECT = {
  id: true,
  student_id: true,
  students: {
    select: {
      admission_number: true,
      profiles: { select: { full_name: true } },
    },
  },
} as const;

/**
 * One id-cursor page of the enrolled roster for a class-section, projecting only
 * the identity fields getMissingGrades needs. Kept as a standalone function so
 * its return type resolves independently of the caller's `cursor` variable
 * (which is reassigned from the result) — an inline findMany would be a circular
 * self-reference (TS7022).
 */
export function fetchMissingRosterPage(
  prisma: PrismaService,
  tenantId: string,
  classSectionId: string,
  cursor: string | null,
) {
  return prisma.student_enrollments.findMany({
    where: {
      deleted_at: null,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      class_section_id: classSectionId,
    },
    select: ROSTER_SELECT,
    orderBy: { id: 'asc' },
    take: 500,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  });
}
