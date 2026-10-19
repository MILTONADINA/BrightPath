import { assertSameLeaf } from './work-and-leave-leaf.helper';
import { readWorkLeaveSet } from './work-and-leave-complete-read.helper';
import {
  readTimesheetEntries,
  readTimesheetFlags,
} from './work-and-leave-json.helper';
import type { timesheet_versions, timesheets } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import {
  addDays,
  buildTimesheetDraft,
  classifyDayEvidence,
  classifyReplay,
  daysBetween,
  fromDbDate,
  localDay,
  planTimesheetDecision,
  requestDigest,
  scheduledMinutesOn,
  toDbDate,
  WL_CODES,
  WlPolicyError,
  type CaptureChannel,
  type DayEvidenceInput,
  type TimesheetEntry,
} from '../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  MANAGER_ROLES,
  TimesheetCorrectionDto,
  TimesheetDecisionDto,
  TimesheetPrepareDto,
  WorkLeaveException,
  type WlActor,
} from './dto/work-and-leave.dto';
import {
  isSelf,
  scheduleView,
  withoutIntent,
  WlKernel,
} from './work-and-leave-kernel.helper';

/**
 * Timesheets (FR-010): events and schedule totals only ever propose; a human who is not the subject approves or corrects, always as a NEW version.
 *
 * Part of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE). The rules live in
 * common/graph-work-and-leave-policy-helper.ts; this class resolves the
 * caller's scope through the shared kernel, runs each effect in ONE transaction
 * together with its audit fact, and turns refusals into the HTTP contract.
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS.
 */

/** An approved leave row always carries its state; a missing one is refused, never read as ''. */
function leaveStateOf(leave: { id: string; status: string | null }): string {
  if (leave.status === null) {
    throw new WlPolicyError(
      WL_CODES.LEAVE_DECISION_INVALID,
      409,
      'An approved leave request has no recorded state.',
      { request_id: leave.id },
    );
  }
  return leave.status;
}

export class TimesheetApprovalHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly k: WlKernel,
  ) {}

  private apiTimesheet(head: timesheets, version: timesheet_versions) {
    return {
      id: head.id,
      staff_id: head.staff_id,
      period_start: fromDbDate(head.period_start),
      period_end: fromDbDate(head.period_end),
      version: version.version,
      state: version.state,
      flags: version.flags,
      entries: version.entries,
      approved_by: version.approved_by,
      approved_at: version.approved_at,
      prior_version_id: version.prior_version_id,
    };
  }

  /** Prepare a draft: events and schedule totals only ever propose, never approve. */
  async prepareTimesheet(actor: WlActor, dto: TimesheetPrepareDto) {
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        const subject = await this.k.subjectOf(actor, dto.staff_id);
        await this.k.assertManages(
          actor,
          subject.organization_id,
          MANAGER_ROLES,
        );
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        const dates = daysBetween(dto.period_start, dto.period_end);
        const digest = requestDigest({
          op: 'timesheet.prepare',
          ...withoutIntent(dto),
        });
        const timeZone = await resolveTenantTimezone(
          this.prisma,
          actor.tenantId,
        );
        const [schedules, observations, leave] = await Promise.all([
          readWorkLeaveSet('timesheet schedules', 100, (take) =>
            this.prisma.work_schedule_versions.findMany({
              where: { ...scope, staff_id: dto.staff_id, status: 'PUBLISHED' },
              orderBy: { id: 'asc' },
              take,
            }),
          ),
          readWorkLeaveSet('timesheet observations', 500, (take) =>
            this.prisma.time_observations.findMany({
              where: {
                ...scope,
                staff_id: dto.staff_id,
                observed_at: {
                  gte: new Date(`${addDays(dates[0], -1)}T00:00:00.000Z`),
                  lt: new Date(
                    `${addDays(dates[dates.length - 1], 2)}T00:00:00.000Z`,
                  ),
                },
              },
              orderBy: [{ observed_at: 'asc' }, { id: 'asc' }],
              take,
            }),
          ),
          readWorkLeaveSet('timesheet leave', 100, (take) =>
            this.prisma.staff_leave_requests.findMany({
              where: {
                ...scope,
                staff_id: dto.staff_id,
                status: { in: ['approved', 'partially_approved'] },
                start_date: { lte: toDbDate(dates[dates.length - 1]) },
                end_date: { gte: toDbDate(dates[0]) },
              },
              select: {
                id: true,
                status: true,
                start_date: true,
                end_date: true,
              },
              orderBy: { id: 'asc' },
              take,
            }),
          ),
        ]);
        const views = schedules.map((r) => scheduleView(r));
        const minutes: Record<string, number> = {};
        const days = dates.map((date) => {
          minutes[date] = scheduledMinutesOn(date, views);
          const covering = leave.find(
            (l) =>
              (fromDbDate(l.start_date) as string) <= date &&
              date <= (fromDbDate(l.end_date) as string),
          );
          const input: DayEvidenceInput = {
            date,
            scheduled: minutes[date] > 0,
            observations: observations
              .filter((o) => localDay(o.observed_at, timeZone) === date)
              .map((o) => ({
                id: o.id,
                state: o.state as 'ACCEPTED' | 'DISPUTED' | 'GAP',
                source: o.source as CaptureChannel,
                corrects_id: o.corrects_id,
              })),
            leave: covering
              ? { request_id: covering.id, state: leaveStateOf(covering) }
              : null,
            approved_entry: null,
            payroll_input: false,
          };
          return classifyDayEvidence(input);
        });
        const draft = buildTimesheetDraft(days, minutes);
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.timesheets.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            if (prior) {
              // A replay of another school's record is answered like a miss.
              if (prior.organization_id !== scope.organization_id)
                throw this.k.notFound();
              classifyReplay(prior.request_digest, digest);
              const version = await tx.timesheet_versions.findFirst({
                where: { ...scope, timesheet_id: prior.id },
                orderBy: { version: 'desc' },
              });
              return {
                ...this.apiTimesheet(
                  prior,
                  version as NonNullable<typeof version>,
                ),
                replayed: true,
              };
            }
            const head = await tx.timesheets.create({
              data: {
                ...scope,
                staff_id: dto.staff_id,
                period_start: toDbDate(dto.period_start),
                period_end: toDbDate(dto.period_end),
                current_version: 1,
                created_by: actor.userId,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            const version = await tx.timesheet_versions.create({
              data: {
                ...scope,
                timesheet_id: head.id,
                staff_id: dto.staff_id,
                subject_user_id: subject.user_id,
                version: 1,
                state: draft.state,
                entries: draft.entries.map((entry) => ({ ...entry })),
                flags: { ...draft.flags },
                created_by: actor.userId,
                intent_id: randomUUID(),
                request_digest: digest,
              },
            });
            await this.k.audit(
              tx,
              actor,
              'timesheet.prepared',
              'timesheet',
              head.id,
              {
                staff_id: dto.staff_id,
                unresolved_days: draft.flags.unresolved_days,
              },
            );
            return this.apiTimesheet(head, version);
          });
        return this.k.withReplay(attempt, async () => {
          const prior = await this.prisma.timesheets.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          if (!prior) return null;
          if (prior.organization_id !== scope.organization_id)
            throw this.k.notFound();
          classifyReplay(prior.request_digest, digest);
          const version = await this.prisma.timesheet_versions.findFirst({
            where: { ...scope, timesheet_id: prior.id },
            orderBy: { version: 'desc' },
          });
          return {
            ...this.apiTimesheet(prior, version as NonNullable<typeof version>),
            replayed: true,
          };
        });
      },
      {
        stale: [
          WL_CODES.TIMESHEET_EXISTS,
          'A timesheet already exists for that period.',
        ],
      },
    );
  }

  /** The current version with the observations behind it, side by side. */
  async getTimesheet(actor: WlActor, timesheetId: string) {
    await this.k.admit(actor);
    return this.k.run(async () => {
      const head = await this.prisma.timesheets.findFirst({
        where: { id: timesheetId, tenant_id: actor.tenantId },
      });
      if (!head) throw this.k.notFound();
      const subject = await this.k.subjectOf(actor, head.staff_id);
      // Authorise against the school the timesheet is stored under, the one
      // the reads below use (the staff member may have transferred since).
      await this.k.assertSelfOrManages(
        actor,
        { ...subject, organization_id: head.organization_id },
        MANAGER_ROLES,
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: head.organization_id,
      };
      const version = await this.prisma.timesheet_versions.findFirst({
        where: {
          ...scope,
          timesheet_id: head.id,
          version: head.current_version,
        },
      });
      if (!version) throw this.k.notFound();
      const observations = await readWorkLeaveSet(
        'timesheet observations',
        500,
        (take) =>
          this.prisma.time_observations.findMany({
            where: {
              ...scope,
              staff_id: head.staff_id,
              observed_at: {
                gte: new Date(
                  `${addDays(fromDbDate(head.period_start) as string, -1)}T00:00:00.000Z`,
                ),
                lt: new Date(
                  `${addDays(fromDbDate(head.period_end) as string, 2)}T00:00:00.000Z`,
                ),
              },
            },
            orderBy: [{ observed_at: 'asc' }, { id: 'asc' }],
            select: {
              id: true,
              source: true,
              observed_at: true,
              uncertainty_seconds: true,
              state: true,
              corrects_id: true,
              entered_by: true,
            },
            take,
          }),
      );
      return { ...this.apiTimesheet(head, version), observations };
    });
  }

  /** Approve or correct: always a NEW version; the original observations stay. */
  async decideTimesheet(
    actor: WlActor,
    timesheetId: string,
    kind: 'APPROVE' | 'CORRECT',
    dto: TimesheetDecisionDto | TimesheetCorrectionDto,
  ) {
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        const head = await this.prisma.timesheets.findFirst({
          where: { id: timesheetId, tenant_id: actor.tenantId },
        });
        if (!head) throw this.k.notFound();
        await this.k.assertManages(actor, head.organization_id, MANAGER_ROLES);
        const subject = await this.k.subjectOf(actor, head.staff_id);
        if (isSelf(subject, actor.userId)) {
          throw new WorkLeaveException(
            WL_CODES.TIMESHEET_SELF_APPROVAL,
            403,
            'You cannot approve or correct your own timesheet.',
          );
        }
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: head.organization_id,
        };
        const review = 'review' in dto ? (dto.review ?? {}) : {};
        const digest = requestDigest({
          op: `timesheet.${kind}`,
          timesheetId,
          ...withoutIntent(dto),
        });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.timesheet_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            assertSameLeaf(prior, scope.organization_id);
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return { ...this.apiTimesheet(head, prior), replayed: true };
            }
            const current = await tx.timesheet_versions.findFirst({
              where: {
                ...scope,
                timesheet_id: head.id,
                version: head.current_version,
              },
            });
            if (!current) throw this.k.notFound();
            const plan = planTimesheetDecision(
              {
                version: current.version,
                state: current.state as 'DRAFT' | 'CORRECTED' | 'APPROVED',
                flags: readTimesheetFlags(current.flags),
                subject_user_id: current.subject_user_id,
              },
              {
                kind,
                expected_version: dto.expected_version,
                actor_user_id: actor.userId,
                review,
              },
            );
            const entries = this.nextEntries(
              readTimesheetEntries(current.entries),
              kind,
              'entries' in dto ? dto.entries : [],
            );
            await this.k.exactlyOne(
              tx.timesheets.updateMany({
                where: {
                  ...scope,
                  id: head.id,
                  current_version: current.version,
                },
                data: { current_version: plan.next_version },
              }),
              WL_CODES.TIMESHEET_STALE,
              'The timesheet changed after you opened it.',
            );
            const now = new Date();
            const version = await tx.timesheet_versions.create({
              data: {
                ...scope,
                timesheet_id: head.id,
                staff_id: head.staff_id,
                subject_user_id: current.subject_user_id,
                version: plan.next_version,
                state: plan.next_state,
                entries: entries.map((entry) => ({ ...entry })),
                flags: { ...readTimesheetFlags(current.flags) },
                approved_by: plan.approved_by,
                approved_at: plan.approved_by ? now : null,
                prior_version_id: current.id,
                reason: dto.reason ?? null,
                created_by: actor.userId,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.k.audit(
              tx,
              actor,
              kind === 'APPROVE' ? 'timesheet.approved' : 'timesheet.corrected',
              'timesheet',
              head.id,
              { version: version.version, reviewed: plan.reviewed },
            );
            return this.apiTimesheet(
              { ...head, current_version: plan.next_version },
              version,
            );
          });
        return this.k.withReplay(attempt, async () => {
          const prior = await this.prisma.timesheet_versions.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          assertSameLeaf(prior, scope.organization_id);
          if (!prior) return null;
          classifyReplay(prior.request_digest, digest);
          return { ...this.apiTimesheet(head, prior), replayed: true };
        });
      },
      {
        stale: [
          WL_CODES.TIMESHEET_STALE,
          'The timesheet changed after you opened it.',
        ],
        check: [
          WL_CODES.TIMESHEET_SELF_APPROVAL,
          'You cannot approve your own timesheet.',
        ],
      },
    );
  }

  /** Approval accepts the proposals for observed days; corrections set minutes. */
  private nextEntries(
    entries: readonly TimesheetEntry[],
    kind: 'APPROVE' | 'CORRECT',
    corrections: readonly { date: string; approved_minutes: number }[],
  ): TimesheetEntry[] {
    const byDate = new Map(
      corrections.map((c) => [c.date, c.approved_minutes]),
    );
    if (kind === 'CORRECT') {
      const known = new Set(entries.map((e) => e.date));
      for (const date of byDate.keys()) {
        if (!known.has(date)) {
          throw new WlPolicyError(
            WL_CODES.TIMESHEET_CORRECTION_INVALID,
            422,
            'A correction names a day inside the period.',
            { date },
          );
        }
      }
    }
    return entries.map((entry) => {
      const corrected = byDate.get(entry.date);
      if (corrected !== undefined)
        return { ...entry, approved_minutes: corrected };
      if (kind === 'APPROVE' && entry.approved_minutes === null) {
        return {
          ...entry,
          approved_minutes:
            entry.status === 'OBSERVED' ? entry.proposed_minutes : 0,
        };
      }
      return entry;
    });
  }
}
