import { Prisma } from '@prisma/client';
import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assessmentAllowed,
  forbiddenEffectKeys,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  assertRecordInScope,
  assertSameDigest,
  auditRefusal,
  findSelfStaff,
  findStaffInScope,
  isUniqueViolation,
  notFound,
  refuse,
  requestDigest,
  requireGrant,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import type { WorkLeaveFullDeps } from './work-leave-deps.provider';
import type {
  WorkLeavePublishCriteriaDto,
  WorkLeaveRecordAssessmentDto,
} from './dto/work-leave-assessment.dto';

/**
 * FR-013 / FR-014 / US-43.8: a performance or development assessment is one
 * versioned record under published job-related criteria and permitted source
 * versions. This module writes ONLY performance_* tables: it has no write path
 * to pay, promotion, discipline or termination records (SC-006), and refuses a
 * body naming such an effect. Wrong school/subject, a conflicted or self
 * assessor, stale criteria and a wrong purpose refuse; a concurrent correction
 * loses on the (assessment_id, version) key with a reviewable conflict;
 * replay of the same intent returns the one stored version.
 */

export async function publishCriteria(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  body: WorkLeavePublishCriteriaDto,
) {
  const scope = await requireGrant(
    deps,
    actor,
    CAP.ASSESSMENT_CRITERIA_PUBLISH,
  );
  assertRecordInScope(scope, body.organization_id);
  const digest = requestDigest(body);
  const prior = await deps.prisma.performance_criteria_versions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return prior;
  }
  const latest = await deps.prisma.performance_criteria_versions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: body.organization_id,
      purpose: body.purpose,
    },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.performance_criteria_versions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: body.organization_id,
        version: (latest?.version ?? 0) + 1,
        purpose: body.purpose,
        criteria: body.criteria as unknown as Prisma.InputJsonValue,
        permitted_sources: body.permitted_sources,
        state: 'PUBLISHED',
        published_by: actor.actorUserId,
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'assessment.criteria.published',
        resourceId: row.id,
        schoolId: body.organization_id,
      },
      { tx },
    );
    return row;
  });
}

function conflictOnCorrection(): DomainException {
  return new DomainException(
    ErrorCode.WORK_LEAVE_VERSION_STALE,
    'The assessment was corrected concurrently; review the current version',
  );
}

export async function recordAssessment(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveRecordAssessmentDto,
) {
  if (forbiddenEffectKeys(body).length > 0) {
    return refuse(
      deps,
      actor,
      'assessment.record.opaque_adverse_inference',
      ErrorCode.WORK_LEAVE_EFFECT_FORBIDDEN,
    );
  }
  const scope = await requireGrant(deps, actor, CAP.ASSESSMENT_RECORD);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    body.staff_id,
    scope,
  );
  const digest = requestDigest(body);
  const prior = await deps.prisma.performance_assessment_versions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return {
      assessment_id: prior.assessment_id,
      version: prior.version,
      corrects_version_id: prior.corrects_version_id,
    };
  }
  const criteria = await deps.prisma.performance_criteria_versions.findFirst({
    where: {
      id: body.criteria_version_id,
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
    },
  });
  const latestCriteria = criteria
    ? await deps.prisma.performance_criteria_versions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          purpose: criteria.purpose,
        },
        orderBy: { version: 'desc' },
        select: { id: true },
      })
    : null;
  const conflicted = await deps.ports.conflicts.isConflicted(
    actor.tenantId,
    actor.actorUserId,
    staff.id,
    'ASSESSMENT',
  );
  const verdict = assessmentAllowed({
    assessorUserId: actor.actorUserId,
    subjectUserId: staff.user_id,
    conflicted,
    criteriaState: criteria?.state ?? null,
    criteriaIsLatest: !!criteria && latestCriteria?.id === criteria.id,
    purpose: body.purpose,
    criteriaPurpose: criteria?.purpose ?? null,
  });
  if (!verdict.ok)
    return refuse(deps, actor, 'assessment.record', verdict.code);
  const permitted = new Set(criteria?.permitted_sources ?? []);
  const codes = new Set(
    Array.isArray(criteria?.criteria)
      ? (criteria?.criteria as { code: string }[]).map((c) => c.code)
      : [],
  );
  if (
    body.source_refs.some((s) => !permitted.has(s.kind)) ||
    body.ratings.some((r) => !codes.has(r.criterion_code))
  ) {
    // An undeclared source (e.g. absence or health data not named by the criteria) is refused.
    return refuse(
      deps,
      actor,
      'assessment.record',
      ErrorCode.WORK_LEAVE_CRITERIA_STALE,
    );
  }
  let assessmentId = body.assessment_id ?? null;
  let current: { id: string; version: number } | null = null;
  if (assessmentId) {
    const existing = await deps.prisma.performance_assessments.findFirst({
      where: {
        id: assessmentId,
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        purpose: body.purpose,
      },
    });
    if (!existing) throw notFound();
    if (existing.current_version !== body.expected_version) {
      await auditRefusal(
        deps,
        actor,
        'assessment.correct',
        ErrorCode.WORK_LEAVE_VERSION_STALE,
      );
      throw conflictOnCorrection();
    }
    current = await deps.prisma.performance_assessment_versions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        assessment_id: existing.id,
        version: existing.current_version,
      },
      select: { id: true, version: true },
    });
  }
  try {
    return await deps.prisma.$transaction(async (tx) => {
      if (!assessmentId) {
        const created = await tx.performance_assessments.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: staff.organization_id,
            staff_id: staff.id,
            purpose: body.purpose,
            current_version: 1,
            intent_id: body.intent_id,
          },
        });
        assessmentId = created.id;
      } else {
        const cas = await tx.performance_assessments.updateMany({
          where: {
            id: assessmentId,
            tenant_id: actor.tenantId,
            organization_id: staff.organization_id,
            current_version: body.expected_version,
          },
          data: { current_version: (body.expected_version ?? 0) + 1 },
        });
        if (cas.count !== 1) throw conflictOnCorrection();
      }
      const version = await tx.performance_assessment_versions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          assessment_id: assessmentId,
          version: current ? current.version + 1 : 1,
          criteria_version_id: body.criteria_version_id,
          source_refs: body.source_refs as unknown as Prisma.InputJsonValue,
          ratings: body.ratings as unknown as Prisma.InputJsonValue,
          reasons: body.reasons,
          assessor_user_id: actor.actorUserId,
          corrects_version_id: current?.id ?? null,
          intent_id: body.intent_id,
          request_digest: digest,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: 'assessment.recorded',
          resourceId: version.id,
          schoolId: staff.organization_id,
        },
        { tx },
      );
      return {
        assessment_id: assessmentId,
        version: version.version,
        corrects_version_id: version.corrects_version_id,
      };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflictOnCorrection();
    throw error;
  }
}

/** Employee (self) or an in-scope assessor reads the assessment and permitted evidence. */
export async function readAssessment(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  assessmentId: string,
) {
  const assessment = await deps.prisma.performance_assessments.findFirst({
    where: { id: assessmentId, tenant_id: actor.tenantId },
  });
  if (!assessment) throw notFound();
  const self = await findSelfStaff(deps.prisma, actor).catch(() => null);
  if (!self || self.id !== assessment.staff_id) {
    assertRecordInScope(
      await requireGrant(deps, actor, CAP.ASSESSMENT_RECORD),
      assessment.organization_id,
    );
  }
  const where = {
    tenant_id: actor.tenantId,
    organization_id: assessment.organization_id,
    assessment_id: assessment.id,
  };
  const [versions, responses, appeals] = await Promise.all([
    deps.prisma.performance_assessment_versions.findMany({
      where,
      orderBy: { version: 'desc' },
      take: 20,
    }),
    deps.prisma.performance_assessment_responses.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 50,
    }),
    deps.prisma.performance_assessment_appeals.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 20,
    }),
  ]);
  return {
    id: assessment.id,
    staff_id: assessment.staff_id,
    purpose: assessment.purpose,
    current_version: assessment.current_version,
    versions: versions.map((v) => ({
      version: v.version,
      criteria_version_id: v.criteria_version_id,
      source_refs: v.source_refs,
      ratings: v.ratings,
      reasons: v.reasons,
      corrects_version_id: v.corrects_version_id,
      recorded_at: v.created_at,
    })),
    responses: responses.map((r) => ({
      version: r.assessment_version,
      kind: r.kind,
      body: r.body,
      created_at: r.created_at,
    })),
    appeals: appeals.map((a) => ({
      version: a.assessment_version,
      state: a.state,
      created_at: a.created_at,
    })),
  };
}
