import { Prisma } from '@prisma/client';
import { LEARNER_ROLES } from '../auth/role-sets';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examEntryScopeWhere,
  requireScopedExamSession,
} from './exams-scope.helper';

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
  // FR-009.b: no role is not staff, so it sees what a learner sees.
  return (roles ?? []).every((role) => LEARNER_ROLES.has(role));
}

/** True when every role the request was authorized with is a learner role. */
export function learnerOnlyRequest(req: {
  authorizedRoles?: readonly string[];
  userRoles?: readonly string[];
}): boolean {
  return isExamLearnerOnly(req.authorizedRoles ?? req.userRoles);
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
  scope: ActorOrganizationScope,
  learnerOnly: boolean,
) {
  // Unknown session and a sibling school's session are the same 404.
  const session = await requireScopedExamSession(
    prisma,
    sessionId,
    tenantId,
    scope,
  );
  return prisma.exam_timetable_entries
    .findMany({
      where: {
        exam_session_id: sessionId,
        tenant_id: tenantId,
        // AND, not a spread: both predicates constrain `exam_sessions`.
        AND: [
          examEntryScopeWhere(scope),
          learnerSessionRelationWhere(learnerOnly),
        ],
      },
      take: 100,
      orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }],
      include: {
        subjects: { select: SUBJECT_APPLIED_SELECT },
        grade_levels: true,
        _count: {
          select: {
            exam_seating: {
              where: {
                tenant_id: tenantId,
                students: {
                  tenant_id: tenantId,
                  organization_id: session.organization_id,
                  deleted_at: null,
                },
              },
            },
            invigilator_assignments: {
              where: {
                tenant_id: tenantId,
                staff: {
                  tenant_id: tenantId,
                  organization_id: session.organization_id,
                  deleted_at: null,
                },
              },
            },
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
