import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { classifyDay } from '../../common/graph-work-and-leave-policy-helper';
import {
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
  WorkLeaveDayQueryDto,
  WorkLeaveManualObservationDto,
} from './dto/work-leave-time.dto';

/**
 * FR-004 / FR-005 / US-43.3: observed time is evidence, not attendance.
 * A manual entry records who entered it, its source note and uncertainty; a
 * correction is a NEW observation linked by `corrects_id` (unique, so one
 * correction per version) and the original is never updated. The day view
 * reports TIME_EVIDENCE_UNRESOLVED, never ABSENT, for a scheduled day without
 * an accepted observation.
 */

export function projectObservation(row: {
  id: string;
  staff_id: string;
  source: string;
  direction: string;
  observed_at: Date;
  work_date: Date;
  uncertainty_seconds: number;
  state: string;
  corrects_id: string | null;
  entered_by: string;
  entry_reason: string | null;
  device_skew_ms: number | null;
  created_at: Date;
}) {
  return {
    id: row.id,
    staff_id: row.staff_id,
    source: row.source,
    direction: row.direction,
    observed_at: row.observed_at.toISOString(),
    work_date: dateOnlyString(row.work_date),
    uncertainty_seconds: row.uncertainty_seconds,
    state: row.state,
    corrects_id: row.corrects_id,
    entered_by: row.entered_by,
    entry_reason: row.entry_reason,
    device_skew_ms: row.device_skew_ms,
    recorded_at: row.created_at.toISOString(),
    record_kind: 'OBSERVED' as const,
  };
}

export async function recordManualObservation(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveManualObservationDto,
) {
  const scope = await requireGrant(deps, actor, CAP.CLOCK_MANUAL);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    body.staff_id,
    scope,
  );
  const digest = requestDigest(body);
  const prior = await deps.prisma.time_observations.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return projectObservation(prior);
  }
  if (body.corrects_id) {
    const original = await deps.prisma.time_observations.findFirst({
      where: {
        id: body.corrects_id,
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
      },
      select: { id: true },
    });
    if (!original) throw notFound();
  }
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const row = await tx.time_observations.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          staff_id: staff.id,
          source: 'MANUAL',
          direction: body.direction,
          observed_at: new Date(body.observed_at),
          work_date: toDateOnly(body.work_date),
          uncertainty_seconds: body.uncertainty_seconds,
          state: 'ACCEPTED',
          corrects_id: body.corrects_id ?? null,
          entry_reason: body.entry_reason,
          entered_by: actor.actorUserId,
          intent_id: body.intent_id,
          request_digest: digest,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: body.corrects_id
            ? 'time.observation.corrected'
            : 'time.observation.recorded',
          resourceId: row.id,
          schoolId: staff.organization_id,
        },
        { tx },
      );
      return projectObservation(row);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      // The original was already corrected: correct the latest version instead.
      await auditRefusal(
        deps,
        actor,
        'time.observation',
        ErrorCode.WORK_LEAVE_VERSION_STALE,
      );
      throw new DomainException(
        ErrorCode.WORK_LEAVE_VERSION_STALE,
        'This observation already has a correction',
      );
    }
    throw error;
  }
}

const DAY_MS = 86_400_000;

/** The ISO weekday (1 = Monday) of a `YYYY-MM-DD` calendar day. */
function isoWeekday(day: string): number {
  const d = toDateOnly(day).getUTCDay();
  return d === 0 ? 7 : d;
}

/**
 * Day view: scheduled vs observed vs leave, kept distinct (FR-004). Bounded:
 * at most 31 days and 500 observations.
 */
export async function readDays(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  query: WorkLeaveDayQueryDto,
) {
  const scope = await requireGrant(deps, actor, CAP.TIME_READ);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    query.staff_id,
    scope,
  );
  const from = toDateOnly(query.from);
  const to = toDateOnly(query.to);
  const span = (to.getTime() - from.getTime()) / DAY_MS;
  if (span < 0 || span > 30) {
    return refuse(
      deps,
      actor,
      'time.days',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  }
  const base = {
    tenant_id: actor.tenantId,
    organization_id: staff.organization_id,
    staff_id: staff.id,
  };
  const [observations, schedules, leave] = await Promise.all([
    deps.prisma.time_observations.findMany({
      where: { ...base, work_date: { gte: from, lte: to } },
      orderBy: [{ work_date: 'asc' }, { observed_at: 'asc' }],
      take: 500,
    }),
    deps.prisma.work_schedule_versions.findMany({
      where: { ...base, state: 'PUBLISHED', effective_from: { lte: to } },
      orderBy: { effective_from: 'desc' },
      take: 12,
      select: { id: true, effective_from: true },
    }),
    deps.prisma.leave_requests.findMany({
      where: {
        ...base,
        state: { in: ['APPROVED', 'PARTLY_APPROVED'] },
        start_date: { lte: to },
        end_date: { gte: from },
      },
      take: 31,
      select: { start_date: true, end_date: true },
    }),
  ]);
  const shifts = schedules.length
    ? await deps.prisma.scheduled_shifts.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: staff.organization_id,
          schedule_version_id: { in: schedules.map((s) => s.id) },
        },
        select: { schedule_version_id: true, day_of_week: true },
        take: 21 * schedules.length,
      })
    : [];
  const days = [];
  for (let t = from.getTime(); t <= to.getTime(); t += DAY_MS) {
    const day = new Date(t).toISOString().slice(0, 10);
    const effective = schedules.find(
      (s) => dateOnlyString(s.effective_from) <= day,
    );
    const scheduled =
      !!effective &&
      shifts.some(
        (s) =>
          s.schedule_version_id === effective.id &&
          s.day_of_week === isoWeekday(day),
      );
    const onLeave = leave.some(
      (l) =>
        dateOnlyString(l.start_date) <= day &&
        dateOnlyString(l.end_date) >= day,
    );
    const dayObs = observations.filter(
      (o) => dateOnlyString(o.work_date) === day,
    );
    // A corrected observation is superseded but stays visible in the list.
    const superseded = new Set(
      dayObs.map((o) => o.corrects_id).filter(Boolean),
    );
    const live = dayObs.filter((o) => !superseded.has(o.id));
    days.push({
      date: day,
      scheduled,
      state: classifyDay({
        scheduled,
        onLeave,
        observationStates: live.map((o) => o.state),
      }),
      observations: dayObs.map(projectObservation),
    });
  }
  return { staff_id: staff.id, days };
}
