import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  checkEffectiveAfter,
  checkExpectedVersion,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  assertRecordInScope,
  assertSameDigest,
  auditRefusal,
  dateOnlyString,
  findStaffInScope,
  isUniqueViolation,
  notFound,
  refuse,
  requestDigest,
  requireGrant,
  toDateOnly,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import type {
  WorkLeaveDraftScheduleDto,
  WorkLeaveIntentDto,
} from './dto/work-leave-terms.dto';

/**
 * FR-003 / US-43.2: a work schedule is a versioned PLAN. It writes only
 * work_schedule_versions and scheduled_shifts: never a time observation,
 * timesheet, leave decision or payroll input. A change is a new version with a
 * later effective date, so the prior published schedule stays effective for
 * its own dates, and the notice obligation is recorded on the version.
 */

export async function draftSchedule(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveDraftScheduleDto,
) {
  const scope = await requireGrant(deps, actor, CAP.SCHEDULE_PUBLISH);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    body.staff_id,
    scope,
  );
  const digest = requestDigest(body);
  const prior = await deps.prisma.work_schedule_versions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return projectSchedule(prior);
  }
  for (const s of body.shifts) {
    if (s.ends_local <= s.starts_local) {
      return refuse(
        deps,
        actor,
        'employment.schedule',
        ErrorCode.WORK_LEAVE_DECISION_INVALID,
      );
    }
  }
  const base = {
    tenant_id: actor.tenantId,
    organization_id: staff.organization_id,
    staff_id: staff.id,
  };
  const latest = await deps.prisma.work_schedule_versions.findFirst({
    where: base,
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const current = latest?.version ?? 0;
  if (!checkExpectedVersion(current, body.expected_version).ok) {
    await auditRefusal(
      deps,
      actor,
      'employment.schedule',
      ErrorCode.WORK_LEAVE_VERSION_STALE,
    );
    throw new DomainException(
      ErrorCode.WORK_LEAVE_VERSION_STALE,
      'Schedule changed since this draft was based',
      {
        current_version: current,
        expected_version: body.expected_version,
      },
    );
  }
  const effective = await latestPublished(deps, base);
  if (
    !checkEffectiveAfter(
      effective ? dateOnlyString(effective.effective_from) : null,
      body.effective_from,
    ).ok
  ) {
    return refuse(
      deps,
      actor,
      'employment.schedule',
      ErrorCode.WORK_LEAVE_EFFECTIVE_OVERLAP,
    );
  }
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const version = await tx.work_schedule_versions.create({
        data: {
          ...base,
          version: current + 1,
          effective_from: toDateOnly(body.effective_from),
          state: 'DRAFT',
          prior_version_id: effective?.id ?? null,
          notice_required: body.notice_required,
          notice_ref: body.notice_required ? (body.notice_ref ?? null) : null,
          created_by: actor.actorUserId,
          intent_id: body.intent_id,
          request_digest: digest,
        },
      });
      await tx.scheduled_shifts.createMany({
        data: body.shifts.map((s) => ({
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          schedule_version_id: version.id,
          day_of_week: s.day_of_week,
          starts_local: s.starts_local,
          ends_local: s.ends_local,
        })),
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: 'employment.schedule.drafted',
          resourceId: version.id,
          schoolId: staff.organization_id,
        },
        { tx },
      );
      return projectSchedule(version);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new DomainException(
        ErrorCode.WORK_LEAVE_VERSION_STALE,
        'Schedule changed since this draft was based',
        {
          expected_version: body.expected_version,
        },
      );
    }
    throw error;
  }
}

async function latestPublished(
  deps: WorkLeaveDeps,
  base: { tenant_id: string; organization_id: string; staff_id: string },
) {
  return deps.prisma.work_schedule_versions.findFirst({
    where: { ...base, state: 'PUBLISHED' },
    orderBy: { effective_from: 'desc' },
    select: { id: true, effective_from: true },
  });
}

export async function publishSchedule(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  scheduleId: string,
  body: WorkLeaveIntentDto,
) {
  const scope = await requireGrant(deps, actor, CAP.SCHEDULE_PUBLISH);
  const row = await deps.prisma.work_schedule_versions.findFirst({
    where: { id: scheduleId, tenant_id: actor.tenantId },
  });
  if (!row) throw notFound();
  assertRecordInScope(scope, row.organization_id);
  if (row.state === 'PUBLISHED') {
    if (row.publish_intent_id === body.intent_id) return projectSchedule(row);
    return refuse(
      deps,
      actor,
      'employment.schedule.publish',
      ErrorCode.WORK_LEAVE_STATE_INVALID,
    );
  }
  const base = {
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    staff_id: row.staff_id,
  };
  const effective = await latestPublished(deps, base);
  if (
    !checkEffectiveAfter(
      effective ? dateOnlyString(effective.effective_from) : null,
      dateOnlyString(row.effective_from),
    ).ok
  ) {
    return refuse(
      deps,
      actor,
      'employment.schedule.publish',
      ErrorCode.WORK_LEAVE_EFFECTIVE_OVERLAP,
    );
  }
  return deps.prisma.$transaction(async (tx) => {
    const now = new Date();
    const updated = await tx.work_schedule_versions.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        state: 'DRAFT',
      },
      data: {
        state: 'PUBLISHED',
        published_by: actor.actorUserId,
        published_at: now,
        publish_intent_id: body.intent_id,
        prior_version_id: effective?.id ?? null,
      },
    });
    if (updated.count !== 1)
      throw new DomainException(
        ErrorCode.WORK_LEAVE_STATE_INVALID,
        'Schedule is no longer a draft',
      );
    await deps.audit.logAwait(
      {
        tenantId: row.tenant_id,
        userId: actor.actorUserId,
        action: 'UPDATE',
        resourceType: 'employment.schedule.published',
        resourceId: row.id,
        schoolId: row.organization_id,
      },
      { tx },
    );
    return projectSchedule({
      ...row,
      state: 'PUBLISHED',
      prior_version_id: effective?.id ?? null,
    });
  });
}

export function projectSchedule(row: {
  id: string;
  staff_id: string;
  version: number;
  effective_from: Date;
  state: string;
  prior_version_id: string | null;
  notice_required: boolean;
  notice_ref: string | null;
}) {
  return {
    id: row.id,
    staff_id: row.staff_id,
    version: row.version,
    effective_from: dateOnlyString(row.effective_from),
    state: row.state,
    prior_version_id: row.prior_version_id,
    notice_required: row.notice_required,
    notice_ref: row.notice_ref,
    // FR-003: a schedule is planned work, never time evidence.
    record_kind: 'SCHEDULED' as const,
  };
}
