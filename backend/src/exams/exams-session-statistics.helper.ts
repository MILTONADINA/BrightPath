import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { requireScopedExamSession } from './exams-scope.helper';

/** Full-session DB counts, with each joined person scoped independently. */
export async function fetchExamSessionStatistics(
  prisma: PrismaService,
  examSessionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const session = await requireScopedExamSession(
    prisma,
    examSessionId,
    tenantId,
    scope,
  );
  // Use the session's own school even for multi-school/tenant-wide callers.
  // Keep full DB-side counts: a take:100 page undercounts large sittings.
  const peopleWhere = {
    tenant_id: tenantId,
    organization_id: session.organization_id,
    deleted_at: null,
  };
  const entryWhere = { exam_session_id: examSessionId, tenant_id: tenantId };
  const [totalExams, totalCandidates, totalInvigilators] = await Promise.all([
    prisma.exam_timetable_entries.count({ where: entryWhere }),
    prisma.exam_seating.count({
      where: {
        tenant_id: tenantId,
        students: peopleWhere,
        exam_timetable_entries: entryWhere,
      },
    }),
    prisma.invigilator_assignments.count({
      where: {
        tenant_id: tenantId,
        staff: peopleWhere,
        exam_timetable_entries: entryWhere,
      },
    }),
  ]);
  return { totalExams, totalCandidates, totalInvigilators };
}
