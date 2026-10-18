import { Prisma } from '@prisma/client';
import { ROLE_HIERARCHY } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';

// The portal's ExamSession contract is
// draft|published|ongoing|completed|canceled. Only the explicit publication
// state and its active/historical successors are safe learner reads. `canceled`
// is excluded because exam_sessions has no published_at stamp, so a session
// canceled directly from draft cannot be distinguished from a released one.
export const LEARNER_VISIBLE_EXAM_SESSION_STATUSES = [
  'published',
  'ongoing',
  'completed',
];

/**
 * A mixed-role caller keeps staff visibility. Otherwise a teacher who also has
 * a parent role would lose access to the draft timetable they are preparing.
 */
export function isExamLearnerOnly(
  roles: readonly string[] | undefined,
): boolean {
  return (
    (roles?.length ?? 0) > 0 &&
    roles!.every((role) => (ROLE_HIERARCHY[role] ?? 0) >= 80)
  );
}

export function learnerSessionRelationWhere(
  learnerOnly: boolean,
): Prisma.exam_timetable_entriesWhereInput {
  return learnerOnly
    ? {
        exam_sessions: {
          status: { in: LEARNER_VISIBLE_EXAM_SESSION_STATUSES },
        },
      }
    : {};
}

/**
 * Learners must not receive timetable entries from a draft session when they
 * know its UUID. Staff retain the unfiltered tenant-scoped planning view.
 */
export async function fetchExamTimetable(
  prisma: PrismaService,
  sessionId: string,
  tenantId: string,
  learnerOnly: boolean,
) {
  return prisma.exam_timetable_entries
    .findMany({
      where: {
        exam_session_id: sessionId,
        tenant_id: tenantId,
        ...learnerSessionRelationWhere(learnerOnly),
      },
      take: 100,
      orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }],
      include: {
        subjects: { select: SUBJECT_APPLIED_SELECT },
        grade_levels: true,
        _count: {
          select: {
            exam_seating: { where: { students: { deleted_at: null } } },
            invigilator_assignments: true,
          },
        },
      },
    })
    .then((entries) =>
      entries.map((e) => ({
        ...e,
        exam_seating: { count: e._count.exam_seating },
        invigilator_assignments: { count: e._count.invigilator_assignments },
      })),
    );
}
