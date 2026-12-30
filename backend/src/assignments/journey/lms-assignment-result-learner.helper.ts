import { PrismaService } from '../../prisma/prisma.service';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import {
  assertJourneyStaffAuthority,
  journeyNotFound,
  journeyPageSize,
  resolveJourneyAssignment,
  resolveJourneyLearner,
} from '../lms-assignment-journey.helper';
import {
  LEARNER_VISIBLE_RESULT_STATES,
  resolveScopedAttempt,
  resultView,
} from './lms-assignment-result.helper';
import { LmsAssignmentJourneyPageQueryDto } from '../dto/lms-assignment-journey.dto';

export async function listLearnerResults(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  assignmentId: string,
) {
  const scope = await resolveJourneyAssignment(prisma, tenantId, assignmentId);
  const { studentId } = await resolveJourneyLearner(prisma, scope, userId);
  const where = { tenant_id: tenantId, organization_id: scope.organizationId };
  const attempts = await prisma.lms_assignment_attempts.findMany({
    where: { ...where, assignment_id: assignmentId, student_id: studentId },
    select: { id: true },
    take: 100,
  });
  const rows = attempts.length
    ? await prisma.assignment_results.findMany({
        where: {
          ...where,
          attempt_id: { in: attempts.map((a) => a.id) },
          state: { in: [...LEARNER_VISIBLE_RESULT_STATES] },
        },
        orderBy: [{ attempt_id: 'asc' }, { result_version: 'desc' }],
        take: 100,
      })
    : [];
  const reads = rows.length
    ? await prisma.assignment_result_reads.findMany({
        where: {
          ...where,
          student_id: studentId,
          result_id: { in: rows.map((r) => r.id) },
        },
        select: { result_id: true, read_at: true },
        take: rows.length,
      })
    : [];
  const readAt = new Map(
    reads.map((r) => [r.result_id, r.read_at.toISOString()]),
  );
  return {
    data: rows.map((row) => ({
      ...resultView(row),
      readAt: readAt.get(row.id) ?? null,
    })),
  };
}

export async function markResultRead(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  resultId: string,
): Promise<void> {
  const result = await prisma.assignment_results.findFirst({
    where: {
      id: resultId,
      tenant_id: tenantId,
      state: { in: [...LEARNER_VISIBLE_RESULT_STATES] },
    },
    select: { id: true, attempt_id: true, organization_id: true },
  });
  if (!result) throw journeyNotFound();
  const { scope, attempt } = await resolveScopedAttempt(
    prisma,
    tenantId,
    result.attempt_id,
  );
  if (scope.organizationId !== result.organization_id) throw journeyNotFound();
  const { studentId } = await resolveJourneyLearner(prisma, scope, userId);
  if (attempt.student_id !== studentId) throw journeyNotFound();
  await prisma.assignment_result_reads.createMany({
    data: [
      {
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        result_id: result.id,
        student_id: studentId,
      },
    ],
    skipDuplicates: true,
  });
}

export async function listResultHistory(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  attemptId: string,
  query: LmsAssignmentJourneyPageQueryDto,
) {
  const { scope } = await resolveScopedAttempt(prisma, tenantId, attemptId);
  await assertJourneyStaffAuthority(
    prisma,
    scope,
    actorId,
    LMS_JOURNEY_CAPABILITY.GRADE,
  );
  const take = journeyPageSize(query.limit);
  const rows = await prisma.assignment_results.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: scope.organizationId,
      attempt_id: attemptId,
    },
    orderBy: { result_version: 'desc' },
    take,
  });
  return { data: rows.map(resultView), nextCursor: null };
}
