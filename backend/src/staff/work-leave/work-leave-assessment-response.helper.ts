import { ErrorCode } from '../../common/errors/error-codes';
import {
  findSelfStaff,
  isUniqueViolation,
  notFound,
  refuse,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import type {
  WorkLeaveAssessmentAppealDto,
  WorkLeaveAssessmentResponseDto,
} from './dto/work-leave-assessment.dto';

/**
 * FR-014: the assessed employee (and only the employee: the staff id comes
 * from the principal) retains a response or accommodation request against an
 * exact version, and appeals that version once. A blocked response is a
 * refusal audited as `opaque adverse inference/blocked response`.
 */

async function ownAssessment(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  assessmentId: string,
  version: number,
) {
  const staff = await findSelfStaff(deps.prisma, actor);
  const assessment = await deps.prisma.performance_assessments.findFirst({
    where: {
      id: assessmentId,
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      staff_id: staff.id,
    },
  });
  if (!assessment) throw notFound();
  const exists = await deps.prisma.performance_assessment_versions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      assessment_id: assessment.id,
      version,
    },
    select: { id: true },
  });
  if (!exists) throw notFound();
  return { staff, assessment };
}

export async function respondToAssessment(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  assessmentId: string,
  body: WorkLeaveAssessmentResponseDto,
) {
  const prior = await deps.prisma.performance_assessment_responses.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) return prior;
  const { staff, assessment } = await ownAssessment(
    deps,
    actor,
    assessmentId,
    body.version,
  );
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.performance_assessment_responses.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        assessment_id: assessment.id,
        assessment_version: body.version,
        staff_id: staff.id,
        kind: body.kind,
        body: body.body,
        intent_id: body.intent_id,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'assessment.responded',
        resourceId: row.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return row;
  });
}

export async function appealAssessment(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  assessmentId: string,
  body: WorkLeaveAssessmentAppealDto,
) {
  const prior = await deps.prisma.performance_assessment_appeals.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) return prior;
  const { staff, assessment } = await ownAssessment(
    deps,
    actor,
    assessmentId,
    body.version,
  );
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const row = await tx.performance_assessment_appeals.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          assessment_id: assessment.id,
          assessment_version: body.version,
          staff_id: staff.id,
          grounds: body.grounds,
          state: 'OPEN',
          intent_id: body.intent_id,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: 'assessment.appealed',
          resourceId: row.id,
          schoolId: staff.organization_id,
        },
        { tx },
      );
      return row;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return refuse(
        deps,
        actor,
        'assessment.appeal',
        ErrorCode.WORK_LEAVE_DECISION_EXISTS,
      );
    }
    throw error;
  }
}
