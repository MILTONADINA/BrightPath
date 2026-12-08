import { NotFoundException } from '@nestjs/common';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { learnerSessionRelationWhere } from './exams-learner-visibility.helper';
import {
  examEntryScopeWhere,
  examPersonScopeWhere,
  requireScopedExamSession,
} from './exams-scope.helper';

// R79: bound the read at the seating-plan cap (GenerateSeatingDto allows 2000).
const MAX_SEATING_ROWS = 2000;

/**
 * Seating of one learner. Staff must hold the learner's school (a learner of a
 * sibling school is the same 404 as an unknown id); a parent/student caller is
 * authorized by the guardian/self relationship ParentChildGuard proves, so no
 * school predicate is placed on the learner. The entry's school is scoped for
 * everyone.
 */
export async function fetchStudentSeating(
  prisma: PrismaService,
  studentId: string,
  examSessionId: string | undefined,
  tenantId: string,
  scope: ActorOrganizationScope,
  learnerOnly: boolean,
) {
  if (examSessionId)
    await requireScopedExamSession(prisma, examSessionId, tenantId, scope);
  if (!learnerOnly) {
    const learner = await prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...examPersonScopeWhere(scope),
      },
      select: { id: true },
    });
    if (!learner) throw new NotFoundException('Student not found');
  }
  return prisma.exam_seating.findMany({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      students: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(!learnerOnly ? examPersonScopeWhere(scope) : {}),
      },
      exam_timetable_entries: {
        exam_session_id: examSessionId,
        AND: [
          examEntryScopeWhere(scope),
          learnerSessionRelationWhere(learnerOnly),
        ],
      },
    },
    // R79: when examSessionId is omitted Prisma drops the relation filter, so
    // this spans every session the student has ever sat — a multi-year cohort
    // can exceed 100 rows. Bound it at the same plan cap and order newest
    // first (idx_exam_seating_created_at) so any truncation drops the oldest
    // sittings rather than an arbitrary page of the current one.
    take: MAX_SEATING_ROWS,
    orderBy: { created_at: 'desc' },
    include: {
      exam_timetable_entries: {
        include: {
          subjects: { select: SUBJECT_APPLIED_SELECT },
          exam_sessions: true,
        },
      },
    },
  });
}
