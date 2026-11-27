import { WORK_LEAVE_CAPABILITIES as CAP } from '../../common/capabilities/work-and-leave.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { timesheetApprovable } from '../../common/graph-work-and-leave-policy-helper';
import {
  assertRecordInScope,
  assertSameDigest,
  dateOnlyString,
  findStaffInScope,
  notFound,
  refuse,
  requestDigest,
  requireGrant,
  toDateOnly,
  type WorkLeaveActor,
} from './work-leave-access.helper';
import type { WorkLeaveFullDeps } from './work-leave-deps.provider';
import type {
  WorkLeaveApproveTimesheetDto,
  WorkLeaveCorrectTimesheetDto,
  WorkLeavePrepareTimesheetDto,
} from './dto/work-leave-timesheet.dto';

/**
 * FR-010 / US-43.6: a timesheet is a versioned record that only a current,
 * configured human authority approves or corrects. Preparing derives entries
 * from observations and leave but always lands as PREPARED: there is no code
 * path from clock events or schedule totals to APPROVED. Disputed, unresolved
 * and leave-overlap entries need explicit review; every approval/correction is
 * a new version; observation ids are copied, never mutated.
 */

export const REVIEW_STATES = [
  'DISPUTED',
  'UNRESOLVED',
  'LEAVE_OVERLAP',
] as const;

interface ObsLite {
  id: string;
  work_date: Date;
  direction: string;
  observed_at: Date;
  state: string;
  corrects_id: string | null;
}

/** Derive one entry per day that has observations or leave. */
export function deriveEntries(
  observations: ObsLite[],
  leaveDays: Map<string, string>,
): {
  work_date: string;
  minutes: number;
  entry_state: string;
  observation_ids: string[];
  leave_request_id: string | null;
}[] {
  const superseded = new Set(
    observations.map((o) => o.corrects_id).filter(Boolean),
  );
  const byDay = new Map<string, ObsLite[]>();
  for (const o of observations) {
    if (superseded.has(o.id)) continue;
    const day = dateOnlyString(o.work_date);
    byDay.set(day, [...(byDay.get(day) ?? []), o]);
  }
  const days = new Set([...byDay.keys(), ...leaveDays.keys()]);
  return [...days].sort().map((day) => {
    const obs = (byDay.get(day) ?? []).sort(
      (a, b) => a.observed_at.getTime() - b.observed_at.getTime(),
    );
    const leaveId = leaveDays.get(day) ?? null;
    const accepted = obs.filter((o) => o.state === 'ACCEPTED');
    const ins = accepted.filter((o) => o.direction === 'IN');
    const outs = accepted.filter((o) => o.direction === 'OUT');
    const paired =
      ins.length === 1 &&
      outs.length === 1 &&
      outs[0].observed_at > ins[0].observed_at;
    const minutes = paired
      ? Math.round(
          (outs[0].observed_at.getTime() - ins[0].observed_at.getTime()) /
            60000,
        )
      : 0;
    let state = 'OBSERVED';
    if (leaveId && obs.length > 0) state = 'LEAVE_OVERLAP';
    else if (leaveId) state = 'LEAVE';
    else if (obs.some((o) => o.state === 'DISPUTED')) state = 'DISPUTED';
    else if (!paired) state = 'UNRESOLVED';
    return {
      work_date: day,
      minutes,
      entry_state: state,
      observation_ids: obs.map((o) => o.id),
      leave_request_id: leaveId,
    };
  });
}

export async function prepareTimesheet(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  body: WorkLeavePrepareTimesheetDto,
) {
  const scope = await requireGrant(deps, actor, CAP.TIMESHEET_PREPARE);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    body.staff_id,
    scope,
  );
  const digest = requestDigest(body);
  const prior = await deps.prisma.timesheets.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: body.intent_id },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return { id: prior.id, current_version: prior.current_version };
  }
  const from = toDateOnly(body.period_start);
  const to = toDateOnly(body.period_end);
  const span = (to.getTime() - from.getTime()) / 86_400_000;
  if (span < 0 || span > 30)
    return refuse(
      deps,
      actor,
      'timesheet.prepare',
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
    );
  const base = {
    tenant_id: actor.tenantId,
    organization_id: staff.organization_id,
    staff_id: staff.id,
  };
  const [observations, leave] = await Promise.all([
    deps.prisma.time_observations.findMany({
      where: { ...base, work_date: { gte: from, lte: to } },
      select: {
        id: true,
        work_date: true,
        direction: true,
        observed_at: true,
        state: true,
        corrects_id: true,
      },
      take: 500,
    }),
    deps.prisma.leave_requests.findMany({
      where: {
        ...base,
        state: { in: ['APPROVED', 'PARTLY_APPROVED'] },
        start_date: { lte: to },
        end_date: { gte: from },
      },
      select: { id: true, start_date: true, end_date: true },
      take: 31,
    }),
  ]);
  const leaveDays = new Map<string, string>();
  for (let t = from.getTime(); t <= to.getTime(); t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    const hit = leave.find(
      (l) =>
        dateOnlyString(l.start_date) <= day &&
        dateOnlyString(l.end_date) >= day,
    );
    if (hit) leaveDays.set(day, hit.id);
  }
  const entries = deriveEntries(observations, leaveDays);
  return deps.prisma.$transaction(async (tx) => {
    const sheet = await tx.timesheets.create({
      data: {
        ...base,
        period_start: from,
        period_end: to,
        current_version: 1,
        intent_id: body.intent_id,
        request_digest: digest,
        created_by: actor.actorUserId,
      },
    });
    const version = await tx.timesheet_versions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        timesheet_id: sheet.id,
        version: 1,
        state: 'PREPARED',
        reviewed_entry_ids: [],
        intent_id: body.intent_id,
        request_digest: digest,
      },
    });
    await tx.timesheet_entries.createMany({
      data: entries.map((e) => ({
        tenant_id: actor.tenantId,
        organization_id: staff.organization_id,
        timesheet_version_id: version.id,
        work_date: toDateOnly(e.work_date),
        minutes: e.minutes,
        entry_state: e.entry_state,
        observation_ids: e.observation_ids,
        leave_request_id: e.leave_request_id,
      })),
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: 'timesheet.prepared',
        resourceId: sheet.id,
        schoolId: staff.organization_id,
      },
      { tx },
    );
    return { id: sheet.id, current_version: 1, state: 'PREPARED', entries };
  });
}

async function loadForDecision(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  timesheetId: string,
  intentId: string,
  digest: string,
) {
  const scope = await requireGrant(deps, actor, CAP.TIMESHEET_APPROVE);
  const sheet = await deps.prisma.timesheets.findFirst({
    where: { id: timesheetId, tenant_id: actor.tenantId },
  });
  if (!sheet) throw notFound();
  assertRecordInScope(scope, sheet.organization_id);
  const prior = await deps.prisma.timesheet_versions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intentId },
  });
  if (prior) {
    assertSameDigest(prior.request_digest, digest);
    return {
      sheet,
      replay: { id: sheet.id, version: prior.version, state: prior.state },
    };
  }
  const subject = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    sheet.staff_id,
    scope,
  );
  const conflicted = await deps.ports.conflicts.isConflicted(
    actor.tenantId,
    actor.actorUserId,
    subject.id,
    'TIMESHEET_APPROVAL',
  );
  if (conflicted !== false)
    return refuse(
      deps,
      actor,
      'timesheet.approve',
      ErrorCode.WORK_LEAVE_CONFLICT_OF_INTEREST,
    );
  const current = await deps.prisma.timesheet_versions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: sheet.organization_id,
      timesheet_id: sheet.id,
      version: sheet.current_version,
    },
  });
  if (!current) throw notFound();
  const entries = await deps.prisma.timesheet_entries.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: sheet.organization_id,
      timesheet_version_id: current.id,
    },
    take: 62,
  });
  return { sheet, subject, current, entries, replay: null };
}

async function appendVersion(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  sheet: { id: string; organization_id: string; current_version: number },
  expected: number,
  data: {
    state: string;
    reason: string | null;
    corrects: string;
    reviewed: string[];
    intentId: string;
    digest: string;
  },
  entries: {
    work_date: Date;
    minutes: number;
    entry_state: string;
    observation_ids: string[];
    leave_request_id: string | null;
  }[],
  auditType: string,
) {
  return deps.prisma.$transaction(async (tx) => {
    const cas = await tx.timesheets.updateMany({
      where: {
        id: sheet.id,
        tenant_id: actor.tenantId,
        organization_id: sheet.organization_id,
        current_version: expected,
      },
      data: { current_version: expected + 1 },
    });
    if (cas.count !== 1)
      throw new DomainException(
        ErrorCode.WORK_LEAVE_VERSION_STALE,
        'Timesheet changed; refresh',
      );
    const version = await tx.timesheet_versions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: sheet.organization_id,
        timesheet_id: sheet.id,
        version: expected + 1,
        state: data.state,
        reason: data.reason,
        decided_by: actor.actorUserId,
        corrects_version_id: data.corrects,
        reviewed_entry_ids: data.reviewed,
        intent_id: data.intentId,
        request_digest: data.digest,
      },
    });
    await tx.timesheet_entries.createMany({
      data: entries.map((e) => ({
        tenant_id: actor.tenantId,
        organization_id: sheet.organization_id,
        timesheet_version_id: version.id,
        work_date: e.work_date,
        minutes: e.minutes,
        entry_state: e.entry_state,
        observation_ids: e.observation_ids,
        leave_request_id: e.leave_request_id,
      })),
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType: auditType,
        resourceId: version.id,
        schoolId: sheet.organization_id,
      },
      { tx },
    );
    return {
      id: sheet.id,
      version: version.version,
      state: version.state,
      corrects_version_id: data.corrects,
    };
  });
}

export async function approveTimesheet(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  timesheetId: string,
  body: WorkLeaveApproveTimesheetDto,
) {
  const digest = requestDigest({ timesheetId, ...body });
  const loaded = await loadForDecision(
    deps,
    actor,
    timesheetId,
    body.intent_id,
    digest,
  );
  if (loaded.replay) return loaded.replay;
  const { sheet, subject, current, entries } = loaded;
  const verdict = timesheetApprovable({
    approverUserId: actor.actorUserId,
    subjectUserId: subject.user_id,
    currentVersion: sheet.current_version,
    expectedVersion: body.expected_version,
    needsReviewEntryIds: entries
      .filter((e) =>
        (REVIEW_STATES as readonly string[]).includes(e.entry_state),
      )
      .map((e) => e.id),
    reviewedEntryIds: body.reviewed_entry_ids,
  });
  if (!verdict.ok)
    return refuse(deps, actor, 'timesheet.approve', verdict.code);
  return appendVersion(
    deps,
    actor,
    sheet,
    body.expected_version,
    {
      state: 'APPROVED',
      reason: body.reason ?? null,
      corrects: current.id,
      reviewed: body.reviewed_entry_ids,
      intentId: body.intent_id,
      digest,
    },
    entries,
    'timesheet.approved',
  );
}

export async function correctTimesheet(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  timesheetId: string,
  body: WorkLeaveCorrectTimesheetDto,
) {
  const digest = requestDigest({ timesheetId, ...body });
  const loaded = await loadForDecision(
    deps,
    actor,
    timesheetId,
    body.intent_id,
    digest,
  );
  if (loaded.replay) return loaded.replay;
  const { sheet, subject, current } = loaded;
  const verdict = timesheetApprovable({
    approverUserId: actor.actorUserId,
    subjectUserId: subject.user_id,
    currentVersion: sheet.current_version,
    expectedVersion: body.expected_version,
    needsReviewEntryIds: [],
    reviewedEntryIds: [],
  });
  if (!verdict.ok)
    return refuse(deps, actor, 'timesheet.correct', verdict.code);
  const ids = [...new Set(body.entries.flatMap((e) => e.observation_ids))];
  const owned = ids.length
    ? await deps.prisma.time_observations.count({
        where: {
          id: { in: ids },
          tenant_id: actor.tenantId,
          organization_id: sheet.organization_id,
          staff_id: subject.id,
        },
      })
    : 0;
  if (owned !== ids.length) throw notFound();
  const entries = body.entries.map((e) => ({
    work_date: toDateOnly(e.work_date),
    minutes: e.minutes,
    entry_state: 'CORRECTED',
    observation_ids: e.observation_ids,
    leave_request_id: e.leave_request_id ?? null,
  }));
  return appendVersion(
    deps,
    actor,
    sheet,
    body.expected_version,
    {
      state: 'APPROVED',
      reason: body.reason,
      corrects: current.id,
      reviewed: [],
      intentId: body.intent_id,
      digest,
    },
    entries,
    'timesheet.corrected',
  );
}
