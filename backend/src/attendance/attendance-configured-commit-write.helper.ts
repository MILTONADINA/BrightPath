import { Prisma } from '@prisma/client';
import { persistAuditWrite } from '../audit/integrity/audit-dual-write.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  COMMIT_MARK_STATUSES,
  CommitConfiguredSessionDto,
} from './dto/attendance-configured-commit.dto';
import { COMMIT_SELECT } from './attendance-configured-commit.helper';
import { attendanceAuditSchoolId } from './attendance-audit-scope.helper';
import { attendanceMutationFact } from './attendance-audit-fact.helper';

/**
 * Write the marks and the commit in one serializable unit. The session's own
 * guards (roster, policy, completeness) run inside the transaction and refuse
 * with coded messages that commitDbRefusal maps to 409.
 */
export async function writeCommit(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  input: {
    actorId: string;
    tenantId: string;
    organizationId: string;
    sessionId: string;
    dto: CommitConfiguredSessionDto;
  },
) {
  const { actorId, tenantId, organizationId, sessionId, dto } = input;
  for (const status of COMMIT_MARK_STATUSES) {
    const learnerIds = dto.marks
      .filter((m) => m.status === status)
      .map((m) => m.learner_id);
    if (learnerIds.length === 0) continue;
    await tx.attendance_session_marks.updateMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        session_id: sessionId,
        learner_id: { in: learnerIds },
      },
      data: { status },
    });
  }
  const commit = await tx.attendance_commits.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      session_id: sessionId,
      intent_id: dto.intent_id,
      base_roster_version: dto.base_roster_version,
      policy_version_id: dto.policy_version_id,
      entry_count: dto.marks.length,
      committed_by: actorId,
    },
    select: COMMIT_SELECT,
  });
  await tx.attendance_commit_marks.createMany({
    data: dto.marks.map((m) => ({
      tenant_id: tenantId,
      organization_id: organizationId,
      commit_id: commit.id,
      session_id: sessionId,
      learner_id: m.learner_id,
      status: m.status,
    })),
  });
  await persistAuditWrite(
    prisma,
    {
      tenantId,
      schoolId: await attendanceAuditSchoolId(tx, tenantId, organizationId),
      userId: actorId,
      action: 'CREATE',
      resourceType: 'AttendanceCommit',
      resourceId: commit.id,
    },
    {
      tx,
      fact: attendanceMutationFact({
        tenantId,
        organizationId,
        operation: 'attendance.session.commit',
        actorId,
        intentId: dto.intent_id,
        outcomeVersion: 1,
        targetRef: `attendance_commits:${commit.id}`,
      }),
    },
  );
  return commit;
}
