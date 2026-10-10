/**
 * Persistence for the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE): employment terms, schedules, manual time entries,
 * capture settings, timesheets, assessments and payroll time inputs. The
 * rules live in common/graph-work-and-leave-policy-helper.ts; this class
 * resolves the caller's scope, runs each effect in ONE transaction together
 * with its audit fact, and turns refusals into the HTTP contract.
 *
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS, so scope is never left to the
 * database policy. Out-of-scope records answer exactly like missing ones.
 */
import { Injectable, Logger } from '@nestjs/common';
import type {
  Prisma,
  capture_capabilities,
  employment_term_versions,
  time_observations,
  timesheet_versions,
  timesheets,
  work_schedule_versions,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { type AppRole } from '../auth/app-roles';
import { managedLeaves } from '../common/leaf-scope.helper';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import {
  CAPTURE_CHANNELS,
  WL_CODES,
  WlPolicyError,
  addDays,
  admitCaptureChannel,
  approvedMinutesTotal,
  assertCapabilityConfig,
  assertNoEmploymentEffect,
  assertScheduleIsPlanOnly,
  bindNoticeToVersion,
  buildTimesheetDraft,
  classifyDayEvidence,
  classifyReplay,
  daysBetween,
  employeeAssessmentView,
  fromDbDate,
  localDay,
  monitoringSignal,
  planAssessment,
  planManualObservation,
  planPayrollTimeInput,
  planScheduleDraft,
  planSchedulePublish,
  planTermChange,
  planTimesheetDecision,
  requestDigest,
  scheduledMinutesOn,
  toDbDate,
  uniqueViolationFields,
  type CaptureChannel,
  type DayEvidenceInput,
  type PayrollSource,
  type ScheduleVersionView,
  type TermVersionView,
  type TimesheetEntry,
  type TimesheetFlags,
  type WlSignal,
} from '../common/graph-work-and-leave-policy-helper';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssessmentAppealDto,
  AssessmentDto,
  AssessmentResponseDto,
  CapabilityDto,
  CriteriaDto,
  HR_ROLES,
  MANAGER_ROLES,
  ManualEntryDto,
  NoticeAckDto,
  PAYROLL_ROLES,
  PayrollTimeInputDto,
  ScheduleDraftDto,
  SchedulePublishDto,
  TermVersionDto,
  TermVersionQueryDto,
  TimesheetCorrectionDto,
  TimesheetDecisionDto,
  TimesheetPrepareDto,
  WorkLeaveException,
  assertHrAdmitted,
  refuseMonitoringFields,
  translateWorkLeaveError,
  type Refusals,
  type WlActor,
} from './dto/work-and-leave.dto';

type Tx = Prisma.TransactionClient;
type Json = Prisma.InputJsonValue;

interface Subject {
  id: string;
  organization_id: string;
  user_id: string;
}

const STALE_TERMS: Refusals = {
  stale: [
    WL_CODES.TERMS_STALE_BASE,
    'The employment terms changed after you opened them.',
  ],
  overlap: [
    WL_CODES.TERMS_OVERLAP,
    'The new terms overlap an effective version.',
  ],
};

/** Request states whose decided days may reach payroll. */
const PAYABLE_LEAVE_STATES: readonly string[] = [
  'approved',
  'partially_approved',
];

const withoutIntent = (dto: object): Record<string, unknown> => {
  const { intent_id: _intent, ...rest } = dto as Record<string, unknown>;
  void _intent;
  return rest;
};

@Injectable()
export class WorkAndLeaveHelper {
  private readonly logger = new Logger(WorkAndLeaveHelper.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly flags: FeatureFlagsService,
  ) {}

  // ───────────────────────────── admission and scope ─────────────────────────────

  /**
   * Fail-closed admission: the whole family is absent (404, byte-identical)
   * unless the server-evaluated flag is on for the tenant. A flag store that
   * cannot answer is "authority unavailable", never an implicit yes.
   */
  async admit(actor: WlActor): Promise<void> {
    await assertHrAdmitted(this.flags, actor.tenantId);
  }

  private notFound(): WorkLeaveException {
    return new WorkLeaveException(
      WL_CODES.NOT_FOUND,
      404,
      'The requested record was not found.',
    );
  }

  private async subjectOf(actor: WlActor, staffId: string): Promise<Subject> {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: actor.tenantId, deleted_at: null },
      select: { id: true, organization_id: true, user_id: true },
    });
    if (!staff) throw this.notFound();
    return staff;
  }

  /**
   * The leaves where the caller holds one of the allowed roles. A role row with
   * a NULL organization_id grants no leaf (ADR-006 section 5): never a wildcard.
   */
  private leavesOf(
    actor: WlActor,
    allowed: readonly AppRole[],
  ): Promise<ReadonlySet<string>> {
    return managedLeaves(this.prisma, actor.tenantId, actor.userId, allowed);
  }

  /** A manager of another leaf is told the record does not exist. */
  private async assertManages(
    actor: WlActor,
    organizationId: string,
    allowed: readonly AppRole[],
  ): Promise<void> {
    if (!(await this.leavesOf(actor, allowed)).has(organizationId)) {
      throw this.notFound();
    }
  }

  /** The subject themself, or a manager of their leaf; anyone else sees 404. */
  private async assertSelfOrManages(
    actor: WlActor,
    subject: Subject,
    allowed: readonly AppRole[],
  ): Promise<'SELF' | 'MANAGER'> {
    if (subject.user_id === actor.userId) return 'SELF';
    await this.assertManages(actor, subject.organization_id, allowed);
    return 'MANAGER';
  }

  // ───────────────────────────── errors, replay and audit ─────────────────────────────

  private signal(signal: WlSignal, details: Record<string, unknown>): void {
    this.logger.warn(JSON.stringify({ signal, ...details }));
  }

  private async run<T>(
    fn: () => Promise<T>,
    refusals: Refusals = {},
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      throw this.translate(error, refusals);
    }
  }

  private translate(error: unknown, refusals: Refusals): unknown {
    return translateWorkLeaveError(error, refusals, (signal, details) =>
      this.signal(signal, details),
    );
  }

  /**
   * Run an effect; when a concurrent request committed the same intent between
   * our replay lookup and our insert, return what that request committed.
   */
  private async withReplay<T>(
    attempt: () => Promise<T>,
    lookup: () => Promise<T | null>,
  ): Promise<T> {
    try {
      return await attempt();
    } catch (error) {
      if (uniqueViolationFields(error).includes('intent_id')) {
        const committed = await lookup();
        if (committed) return committed;
      }
      throw error;
    }
  }

  /** The audit fact is written in the same transaction as the effect. */
  private audit(
    tx: Tx,
    actor: WlActor,
    action: string,
    resourceType: string,
    resourceId: string,
    changes: Record<string, unknown>,
  ) {
    return tx.audit_logs.create({
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.userId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        changes: changes as Json,
        status: 'success',
      },
    });
  }

  private async exactlyOne(
    pending: Promise<{ count: number }>,
    code: string,
    message: string,
  ): Promise<void> {
    if ((await pending).count !== 1)
      throw new WorkLeaveException(code, 409, message);
  }

  // ───────────────────────────── employment terms ─────────────────────────────

  private termView(row: {
    id: string;
    version: number;
    effective_from: Date;
    effective_to: Date | null;
    superseded_by_id: string | null;
  }): TermVersionView {
    return {
      id: row.id,
      version: row.version,
      effective_from: fromDbDate(row.effective_from) as string,
      effective_to: fromDbDate(row.effective_to),
      superseded_by_id: row.superseded_by_id,
    };
  }

  private apiTerm(row: employment_term_versions) {
    return {
      id: row.id,
      staff_id: row.staff_id,
      version: row.version,
      effective_from: fromDbDate(row.effective_from),
      effective_to: fromDbDate(row.effective_to),
      schedule_ref: row.schedule_ref,
      location_ref: row.location_ref,
      compensation_ref: row.compensation_ref,
      benefits_ref: row.benefits_ref,
      reason: row.reason,
      prior_version_id: row.prior_version_id,
      corrects_version_id: row.corrects_version_id,
      superseded_by_id: row.superseded_by_id,
      notice_ref: row.notice_ref,
      created_at: row.created_at,
    };
  }

  /** New effective term version: compare-and-swap, linked correction, no overwrite. */
  async createTermVersion(
    actor: WlActor,
    staffId: string,
    dto: TermVersionDto,
  ) {
    await this.admit(actor);
    return this.run(async () => {
      const subject = await this.subjectOf(actor, staffId);
      await this.assertManages(actor, subject.organization_id, HR_ROLES);
      // Separation of duties (O-16-2, O-43-1d): nobody changes their own
      // terms, compensation included; a second principal does it.
      if (subject.user_id === actor.userId) {
        throw new WorkLeaveException(
          WL_CODES.TERMS_SELF_CHANGE,
          403,
          'Your own terms are changed by another principal.',
        );
      }
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: subject.organization_id,
      };
      const digest = requestDigest({
        op: 'terms',
        staffId,
        ...withoutIntent(dto),
      });
      const byIntent = () =>
        this.prisma.employment_term_versions.findFirst({
          where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        });
      const attempt = () =>
        this.prisma.$transaction(async (tx) => {
          const prior = await tx.employment_term_versions.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          if (prior) {
            classifyReplay(prior.request_digest, digest);
            return { ...this.apiTerm(prior), replayed: true };
          }
          const history = await tx.employment_term_versions.findMany({
            where: { ...scope, staff_id: staffId },
            orderBy: { version: 'desc' },
            take: 200,
          });
          const plan = planTermChange(
            history.map((r) => this.termView(r)),
            {
              expected_version: dto.expected_version,
              effective_from: dto.effective_from,
              effective_to: dto.effective_to,
              corrects_version: dto.corrects_version,
              reason: dto.reason,
            },
          );
          const id = randomUUID();
          if (plan.close_prior) {
            await this.exactlyOne(
              tx.employment_term_versions.updateMany({
                where: {
                  ...scope,
                  id: plan.close_prior.id,
                  effective_to: null,
                  superseded_by_id: null,
                },
                data: { effective_to: toDbDate(plan.close_prior.effective_to) },
              }),
              WL_CODES.TERMS_STALE_BASE,
              'The employment terms changed after you opened them.',
            );
          }
          if (plan.supersede) {
            await this.exactlyOne(
              tx.employment_term_versions.updateMany({
                where: {
                  ...scope,
                  id: plan.supersede.id,
                  superseded_by_id: null,
                },
                data: { superseded_by_id: id },
              }),
              WL_CODES.TERMS_ALREADY_CORRECTED,
              'That version was already corrected.',
            );
          }
          const row = await tx.employment_term_versions.create({
            data: {
              ...scope,
              id,
              staff_id: staffId,
              version: plan.version,
              effective_from: toDbDate(plan.effective_from),
              effective_to: plan.effective_to
                ? toDbDate(plan.effective_to)
                : null,
              schedule_ref: dto.schedule_ref ?? null,
              location_ref: dto.location_ref ?? null,
              compensation_ref: dto.compensation_ref ?? null,
              benefits_ref: dto.benefits_ref ?? null,
              reason: dto.reason,
              prior_version_id: plan.prior_version_id,
              corrects_version_id: plan.corrects_version_id,
              notice_ref: dto.notice_ref ?? null,
              created_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.audit(
            tx,
            actor,
            'employment.terms.versioned',
            'employment_term_version',
            row.id,
            {
              version: row.version,
              staff_id: staffId,
              corrects: plan.corrects_version_id,
            },
          );
          return this.apiTerm(row);
        });
      return this.withReplay(attempt, async () => {
        const row = await byIntent();
        return row ? { ...this.apiTerm(row), replayed: true } : null;
      });
    }, STALE_TERMS);
  }

  /** Readable history: the employee sees their own terms, HR any in scope. */
  async listTermVersions(
    actor: WlActor,
    staffId: string,
    query: TermVersionQueryDto,
  ) {
    await this.admit(actor);
    return this.run(async () => {
      const subject = await this.subjectOf(actor, staffId);
      await this.assertSelfOrManages(actor, subject, HR_ROLES);
      const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
      const rows = await this.prisma.employment_term_versions.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
          staff_id: staffId,
          ...(query.after_version
            ? { version: { lt: query.after_version } }
            : {}),
        },
        orderBy: { version: 'desc' },
        take: limit + 1,
      });
      const page = rows.slice(0, limit);
      return {
        data: page.map((r) => this.apiTerm(r)),
        next_after_version:
          rows.length > limit ? page[page.length - 1].version : null,
      };
    });
  }

  /** Bind the employee notice or acceptance to the exact version. */
  async acknowledgeNotice(
    actor: WlActor,
    staffId: string,
    version: number,
    dto: NoticeAckDto,
  ) {
    await this.admit(actor);
    return this.run(
      async () => {
        const subject = await this.subjectOf(actor, staffId);
        const who = await this.assertSelfOrManages(actor, subject, HR_ROLES);
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        const digest = requestDigest({
          op: 'notice',
          staffId,
          version,
          ...withoutIntent(dto),
        });
        return this.prisma.$transaction(async (tx) => {
          const prior = await tx.employment_notice_acknowledgements.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          if (prior) {
            classifyReplay(prior.request_digest, digest);
            return {
              id: prior.id,
              term_version_id: prior.term_version_id,
              kind: prior.kind,
              replayed: true,
            };
          }
          const history = await tx.employment_term_versions.findMany({
            where: { ...scope, staff_id: staffId },
            orderBy: { version: 'desc' },
            take: 200,
          });
          const target = history.find((r) => r.version === version);
          const bound = target
            ? await tx.employment_notice_acknowledgements.findMany({
                where: { ...scope, term_version_id: target.id },
                select: { kind: true },
                take: 5,
              })
            : [];
          const binding = bindNoticeToVersion(
            history.map((r) => this.termView(r)),
            version,
            bound.map((b) => b.kind),
            dto.kind,
          );
          const row = await tx.employment_notice_acknowledgements.create({
            data: {
              ...scope,
              staff_id: staffId,
              term_version_id: binding.term_version_id,
              kind: binding.kind,
              acknowledged_by: actor.userId,
              on_behalf: who === 'MANAGER',
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.audit(
            tx,
            actor,
            'employment.notice.acknowledged',
            'employment_term_version',
            binding.term_version_id,
            {
              version,
              kind: binding.kind,
              on_behalf: who === 'MANAGER',
            },
          );
          return {
            id: row.id,
            term_version_id: row.term_version_id,
            kind: row.kind,
          };
        });
      },
      {
        stale: [
          WL_CODES.NOTICE_ALREADY_BOUND,
          'This version already carries that notice.',
        ],
      },
    );
  }

  // ───────────────────────────────── schedules ─────────────────────────────────

  private scheduleView(row: work_schedule_versions): ScheduleVersionView {
    return {
      id: row.id,
      version: row.version,
      effective_from: fromDbDate(row.effective_from) as string,
      effective_to: fromDbDate(row.effective_to),
      status: row.status as 'DRAFT' | 'PUBLISHED',
      shifts: row.shifts as unknown as ScheduleVersionView['shifts'],
    };
  }

  private apiSchedule(row: work_schedule_versions) {
    return {
      id: row.id,
      staff_id: row.staff_id,
      version: row.version,
      status: row.status,
      effective_from: fromDbDate(row.effective_from),
      effective_to: fromDbDate(row.effective_to),
      shifts: row.shifts,
      notice_ref: row.notice_ref,
      published_at: row.published_at,
    };
  }

  /** Draft a schedule version: planned work only, nothing else is created. */
  async draftSchedule(actor: WlActor, dto: ScheduleDraftDto) {
    await this.admit(actor);
    return this.run(
      async () => {
        const subject = await this.subjectOf(actor, dto.staff_id);
        await this.assertManages(actor, subject.organization_id, MANAGER_ROLES);
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        const digest = requestDigest({
          op: 'schedule.draft',
          ...withoutIntent(dto),
        });
        const byIntent = () =>
          this.prisma.work_schedule_versions.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.work_schedule_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return { ...this.apiSchedule(prior), replayed: true };
            }
            const history = await tx.work_schedule_versions.findMany({
              where: { ...scope, staff_id: dto.staff_id },
              orderBy: { version: 'desc' },
              take: 200,
            });
            const plan = planScheduleDraft(
              history.map((r) => this.scheduleView(r)),
              {
                expected_version: dto.expected_version,
                effective_from: dto.effective_from,
                shifts: dto.shifts,
              },
            );
            const row = await tx.work_schedule_versions.create({
              data: {
                ...scope,
                staff_id: dto.staff_id,
                version: plan.version,
                effective_from: toDbDate(plan.effective_from),
                status: 'DRAFT',
                shifts: dto.shifts as unknown as Json,
                prior_version_id: plan.prior_version_id,
                created_by: actor.userId,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.audit(
              tx,
              actor,
              'employment.schedule.drafted',
              'work_schedule_version',
              row.id,
              {
                version: row.version,
                staff_id: dto.staff_id,
              },
            );
            return this.apiSchedule(row);
          });
        return this.withReplay(attempt, async () => {
          const row = await byIntent();
          return row ? { ...this.apiSchedule(row), replayed: true } : null;
        });
      },
      {
        stale: [
          WL_CODES.SCHEDULE_STALE_BASE,
          'The schedule changed after you opened it.',
        ],
      },
    );
  }

  /**
   * Publish: the prior schedule keeps its dates, the notice obligation is
   * recorded. A retry is recognised by the publish intent (persisted with the
   * schedule and bound to a digest of what was asked), never guessed from the
   * notice text: the same intent returns what it committed, a changed request
   * under the same intent is a conflict.
   */
  async publishSchedule(
    actor: WlActor,
    scheduleId: string,
    dto: SchedulePublishDto,
  ) {
    await this.admit(actor);
    return this.run(
      async () => {
        const draft = await this.prisma.work_schedule_versions.findFirst({
          where: { id: scheduleId, tenant_id: actor.tenantId },
        });
        if (!draft) throw this.notFound();
        await this.assertManages(actor, draft.organization_id, MANAGER_ROLES);
        const digest = requestDigest({
          op: 'schedule.publish',
          scheduleId,
          notice_ref: dto.notice_ref.trim(),
        });
        const committed = async () => {
          const row = await this.prisma.work_schedule_versions.findFirst({
            where: {
              tenant_id: actor.tenantId,
              publish_intent_id: dto.intent_id,
            },
          });
          if (!row) return null;
          classifyReplay(row.publish_digest, digest);
          return { ...this.apiSchedule(row), replayed: true };
        };
        const replay = await committed();
        if (replay) return replay;
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: draft.organization_id,
        };
        try {
          return await this.prisma.$transaction(async (tx) => {
            const history = await tx.work_schedule_versions.findMany({
              where: { ...scope, staff_id: draft.staff_id },
              orderBy: { version: 'desc' },
              take: 200,
            });
            const plan = planSchedulePublish(
              history.map((r) => this.scheduleView(r)),
              draft.version,
              { notice_ref: dto.notice_ref },
            );
            // A schedule is planned work: publishing creates no clock event,
            // timesheet, leave decision or payroll input (FR-003).
            assertScheduleIsPlanOnly(plan.side_effects);
            if (plan.close_prior) {
              await this.exactlyOne(
                tx.work_schedule_versions.updateMany({
                  where: {
                    ...scope,
                    id: plan.close_prior.id,
                    status: 'PUBLISHED',
                    effective_to: null,
                  },
                  data: {
                    effective_to: toDbDate(plan.close_prior.effective_to),
                  },
                }),
                WL_CODES.SCHEDULE_OVERLAP,
                'The schedule in force changed; review it and publish again.',
              );
            }
            const now = new Date();
            await this.exactlyOne(
              tx.work_schedule_versions.updateMany({
                where: { ...scope, id: draft.id, status: 'DRAFT' },
                data: {
                  status: 'PUBLISHED',
                  notice_ref: plan.notice.notice_ref,
                  notice_recorded_at: now,
                  published_by: actor.userId,
                  published_at: now,
                  publish_intent_id: dto.intent_id,
                  publish_digest: digest,
                },
              }),
              WL_CODES.SCHEDULE_NOT_DRAFT,
              'Only a draft schedule can be published.',
            );
            await this.audit(
              tx,
              actor,
              'employment.schedule.published',
              'work_schedule_version',
              draft.id,
              {
                version: draft.version,
                staff_id: draft.staff_id,
                notice_recorded: true,
              },
            );
            const row = await tx.work_schedule_versions.findFirst({
              where: { ...scope, id: draft.id },
            });
            return this.apiSchedule(row as NonNullable<typeof row>);
          });
        } catch (error) {
          // A concurrent publish of the same intent won: its commit is the answer.
          if (
            error instanceof WorkLeaveException &&
            (error.code as string) === WL_CODES.SCHEDULE_NOT_DRAFT
          ) {
            const winner = await committed();
            if (winner) return winner;
          }
          throw error;
        }
      },
      {
        overlap: [
          WL_CODES.SCHEDULE_OVERLAP,
          'This schedule overlaps the schedule in force.',
        ],
      },
    );
  }

  // ───────────────────────────── capture settings and manual time ─────────────────────────────

  private apiCapability(row: capture_capabilities) {
    return {
      organization_id: row.organization_id,
      channel: row.channel,
      enabled: row.enabled,
      impact_assessment_id: row.impact_assessment_id,
      accessible_alternative_id: row.accessible_alternative_id,
    };
  }

  /** Per-leaf channel setting: off by default; monitoring needs both approvals. */
  async putCapability(actor: WlActor, channel: string, dto: CapabilityDto) {
    await this.admit(actor);
    return this.run(
      async () => {
        if (!(CAPTURE_CHANNELS as readonly string[]).includes(channel)) {
          throw new WorkLeaveException(
            WL_CODES.CAPABILITY_CHANNEL_INVALID,
            400,
            'Unknown capture channel.',
          );
        }
        const org = await this.prisma.organizations.findFirst({
          where: { id: dto.organization_id, tenant_id: actor.tenantId },
          select: { id: true },
        });
        if (!org) throw this.notFound();
        await this.assertManages(actor, org.id, HR_ROLES);
        const typed = channel as CaptureChannel;
        const config = assertCapabilityConfig(typed, {
          enabled: dto.enabled,
          impact_assessment_id: dto.impact_assessment_id ?? null,
          accessible_alternative_id: dto.accessible_alternative_id ?? null,
        });
        return this.prisma.$transaction(async (tx) => {
          const row = await tx.capture_capabilities.upsert({
            where: {
              tenant_id_organization_id_channel: {
                tenant_id: actor.tenantId,
                organization_id: org.id,
                channel: typed,
              },
            },
            create: {
              tenant_id: actor.tenantId,
              organization_id: org.id,
              channel: typed,
              ...config,
              updated_by: actor.userId,
            },
            update: {
              ...config,
              updated_by: actor.userId,
              updated_at: new Date(),
            },
          });
          const warning = monitoringSignal({ channel: typed, ...config });
          if (warning) this.signal(warning, { organization_id: org.id });
          await this.audit(
            tx,
            actor,
            'capture.capability.changed',
            'capture_capability',
            row.id,
            {
              channel: typed,
              enabled: config.enabled,
            },
          );
          return this.apiCapability(row);
        });
      },
      {
        check: [
          WL_CODES.APPROVAL_REQUIRED,
          'Turning this capture method on needs its approvals.',
        ],
      },
    );
  }

  /** Manual time entry: who entered it, the source and the uncertainty. */
  async recordManualObservation(actor: WlActor, dto: ManualEntryDto) {
    await this.admit(actor);
    refuseMonitoringFields(dto);
    return this.run(
      async () => {
        const staffId =
          dto.staff_id ??
          (
            await this.prisma.staff.findFirst({
              where: {
                user_id: actor.userId,
                tenant_id: actor.tenantId,
                deleted_at: null,
              },
              select: { id: true },
            })
          )?.id;
        if (!staffId) throw this.notFound();
        const subject = await this.subjectOf(actor, staffId);
        await this.assertSelfOrManages(actor, subject, MANAGER_ROLES);
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        const capability = await this.prisma.capture_capabilities.findFirst({
          where: { ...scope, channel: 'MANUAL' },
        });
        admitCaptureChannel(
          'MANUAL',
          capability && {
            channel: 'MANUAL',
            enabled: capability.enabled,
            impact_assessment_id: capability.impact_assessment_id,
            accessible_alternative_id: capability.accessible_alternative_id,
          },
        );
        const digest = requestDigest({
          op: 'manual',
          staffId,
          ...withoutIntent(dto),
        });
        const apiRow = (row: time_observations) => ({
          id: row.id,
          staff_id: row.staff_id,
          source: row.source,
          observed_at: row.observed_at,
          uncertainty_seconds: row.uncertainty_seconds,
          state: row.state,
          corrects_id: row.corrects_id,
          entered_by: row.entered_by,
        });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.time_observations.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return { ...apiRow(prior), replayed: true };
            }
            let corrects: { id: string; superseded_by: string | null } | null =
              null;
            if (dto.corrects_id) {
              const original = await tx.time_observations.findFirst({
                where: { ...scope, staff_id: staffId, id: dto.corrects_id },
                select: { id: true },
              });
              if (!original) throw this.notFound();
              const replacement = await tx.time_observations.findFirst({
                where: {
                  ...scope,
                  staff_id: staffId,
                  corrects_id: original.id,
                },
                select: { id: true },
              });
              corrects = {
                id: original.id,
                superseded_by: replacement?.id ?? null,
              };
            }
            const plan = planManualObservation({
              entered_by: actor.userId,
              subject_user_id: subject.user_id,
              observed_at: dto.observed_at,
              now: new Date(),
              uncertainty_seconds: dto.uncertainty_seconds,
              corrects,
            });
            const row = await tx.time_observations.create({
              data: {
                ...scope,
                staff_id: staffId,
                source: plan.source,
                observed_at: plan.observed_at,
                uncertainty_seconds: plan.uncertainty_seconds,
                state: plan.state,
                corrects_id: plan.corrects_id,
                entered_by: plan.entered_by,
                capture_capability_id: capability?.id ?? null,
                note: dto.note ?? null,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.audit(
              tx,
              actor,
              plan.corrects_id
                ? 'time.observation.corrected'
                : 'time.observation.recorded',
              'time_observation',
              row.id,
              {
                staff_id: staffId,
                source: 'MANUAL',
                corrects: plan.corrects_id,
              },
            );
            return apiRow(row);
          });
        return this.withReplay(attempt, async () => {
          const row = await this.prisma.time_observations.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          return row ? { ...apiRow(row), replayed: true } : null;
        });
      },
      {
        stale: [
          WL_CODES.OBSERVATION_ALREADY_CORRECTED,
          'That entry was already corrected.',
        ],
      },
    );
  }

  // ───────────────────────────────── timesheets ─────────────────────────────────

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
    await this.admit(actor);
    return this.run(
      async () => {
        const subject = await this.subjectOf(actor, dto.staff_id);
        await this.assertManages(actor, subject.organization_id, MANAGER_ROLES);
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
          this.prisma.work_schedule_versions.findMany({
            where: { ...scope, staff_id: dto.staff_id, status: 'PUBLISHED' },
            take: 100,
          }),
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
            orderBy: { observed_at: 'asc' },
            take: 500,
          }),
          this.prisma.staff_leave_requests.findMany({
            where: {
              tenant_id: actor.tenantId,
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
            take: 100,
          }),
        ]);
        const views = schedules.map((r) => this.scheduleView(r));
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
              ? { request_id: covering.id, state: covering.status ?? '' }
              : null,
            approved_entry: null,
            payroll_input: false,
          };
          return classifyDayEvidence(input);
        });
        const draft = buildTimesheetDraft(days, minutes);
        return this.prisma.$transaction(async (tx) => {
          const prior = await tx.timesheets.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          if (prior) {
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
              entries: draft.entries as unknown as Json,
              flags: draft.flags as unknown as Json,
              created_by: actor.userId,
              intent_id: randomUUID(),
              request_digest: digest,
            },
          });
          await this.audit(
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
    await this.admit(actor);
    return this.run(async () => {
      const head = await this.prisma.timesheets.findFirst({
        where: { id: timesheetId, tenant_id: actor.tenantId },
      });
      if (!head) throw this.notFound();
      const subject = await this.subjectOf(actor, head.staff_id);
      await this.assertSelfOrManages(actor, subject, MANAGER_ROLES);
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
      if (!version) throw this.notFound();
      const observations = await this.prisma.time_observations.findMany({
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
        orderBy: { observed_at: 'asc' },
        select: {
          id: true,
          source: true,
          observed_at: true,
          uncertainty_seconds: true,
          state: true,
          corrects_id: true,
          entered_by: true,
        },
        take: 500,
      });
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
    await this.admit(actor);
    return this.run(
      async () => {
        const head = await this.prisma.timesheets.findFirst({
          where: { id: timesheetId, tenant_id: actor.tenantId },
        });
        if (!head) throw this.notFound();
        await this.assertManages(actor, head.organization_id, MANAGER_ROLES);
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
        return this.prisma.$transaction(async (tx) => {
          const prior = await tx.timesheet_versions.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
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
          if (!current) throw this.notFound();
          const plan = planTimesheetDecision(
            {
              version: current.version,
              state: current.state as 'DRAFT' | 'CORRECTED' | 'APPROVED',
              flags: current.flags as unknown as TimesheetFlags,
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
            current.entries as unknown as TimesheetEntry[],
            kind,
            'entries' in dto ? dto.entries : [],
          );
          await this.exactlyOne(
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
              entries: entries as unknown as Json,
              flags: current.flags as Json,
              approved_by: plan.approved_by,
              approved_at: plan.approved_by ? now : null,
              prior_version_id: current.id,
              reason: dto.reason ?? null,
              created_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.audit(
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

  // ───────────────────────────────── performance ─────────────────────────────────

  /** Publish a criteria version (CAS); health data is never a permitted source. */
  async publishCriteria(actor: WlActor, dto: CriteriaDto) {
    await this.admit(actor);
    return this.run(
      async () => {
        const org = await this.prisma.organizations.findFirst({
          where: { id: dto.organization_id, tenant_id: actor.tenantId },
          select: { id: true },
        });
        if (!org) throw this.notFound();
        await this.assertManages(actor, org.id, HR_ROLES);
        const scope = { tenant_id: actor.tenantId, organization_id: org.id };
        const digest = requestDigest({ op: 'criteria', ...withoutIntent(dto) });
        return this.prisma.$transaction(async (tx) => {
          const prior = await tx.performance_criteria_versions.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          if (prior) {
            classifyReplay(prior.request_digest, digest);
            return { id: prior.id, version: prior.version, replayed: true };
          }
          const latest = await tx.performance_criteria_versions.findFirst({
            where: scope,
            orderBy: { version: 'desc' },
            select: { version: true },
          });
          const current = latest?.version ?? 0;
          if (dto.expected_version !== current) {
            throw new WorkLeaveException(
              WL_CODES.CRITERIA_STALE_BASE,
              409,
              'The criteria were republished after you opened them.',
              {
                expected_version: dto.expected_version,
                current_version: current,
              },
            );
          }
          const row = await tx.performance_criteria_versions.create({
            data: {
              ...scope,
              version: current + 1,
              effective_from: toDbDate(dto.effective_from),
              criteria: dto.criteria as unknown as Json,
              permitted_sources: dto.permitted_sources,
              published_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.audit(
            tx,
            actor,
            'assessment.criteria.published',
            'performance_criteria_version',
            row.id,
            {
              version: row.version,
            },
          );
          return { id: row.id, version: row.version };
        });
      },
      {
        stale: [
          WL_CODES.CRITERIA_STALE_BASE,
          'The criteria were republished after you opened them.',
        ],
        check: [
          WL_CODES.SOURCE_FORBIDDEN,
          'That kind of data is never an assessment input.',
        ],
      },
    );
  }

  /**
   * The record's current version for each evidence kind the server can verify
   * in the employee's scope. Every other declared kind has no versioned store in
   * this release: its id and version are only what the caller asserted, so it is
   * returned unverified and recorded as such (the employee sees the mark).
   */
  private async currentSourceVersion(
    tx: Tx,
    tenantId: string,
    subject: Subject,
    source: { kind: string; id: string; version: number },
  ): Promise<{ version: number; verified: boolean }> {
    const scope = {
      tenant_id: tenantId,
      organization_id: subject.organization_id,
      staff_id: subject.id,
    };
    if (source.kind === 'TIMESHEET_VERSION') {
      const row = await tx.timesheet_versions.findFirst({
        where: { ...scope, id: source.id },
        select: { timesheet_id: true },
      });
      if (!row) throw this.notFound();
      const head = await tx.timesheets.findFirst({
        where: { id: row.timesheet_id, tenant_id: scope.tenant_id },
        select: { current_version: true },
      });
      return {
        version: head?.current_version ?? source.version,
        verified: true,
      };
    }
    if (source.kind === 'LEAVE_REQUEST_VERSION') {
      const row = await tx.leave_request_versions.findFirst({
        where: { ...scope, id: source.id },
        select: { leave_request_id: true },
      });
      if (!row) throw this.notFound();
      const head = await tx.staff_leave_requests.findFirst({
        where: { id: row.leave_request_id, tenant_id: scope.tenant_id },
        select: { version: true },
      });
      return { version: head?.version ?? source.version, verified: true };
    }
    return { version: source.version, verified: false };
  }

  /** Record (or correct) an assessment: exact criteria and sources, no effect. */
  async recordAssessment(actor: WlActor, dto: AssessmentDto) {
    await this.admit(actor);
    return this.run(
      async () => {
        const subject = await this.subjectOf(actor, dto.staff_id);
        const assessorLeaves = [...(await this.leavesOf(actor, MANAGER_ROLES))];
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        if (dto.expected_version > 0 && !dto.assessment_id) {
          throw new WorkLeaveException(
            WL_CODES.ASSESSMENT_ID_REQUIRED,
            400,
            'Correcting an assessment names it.',
          );
        }
        const digest = requestDigest({
          op: 'assessment',
          ...withoutIntent(dto),
        });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.performance_assessment_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return {
                assessment_id: prior.assessment_id,
                version: prior.version,
                replayed: true,
              };
            }
            const requested = await tx.performance_criteria_versions.findFirst({
              where: { ...scope, version: dto.criteria_version },
            });
            const latest = await tx.performance_criteria_versions.findFirst({
              where: scope,
              orderBy: { version: 'desc' },
              select: { version: true },
            });
            if (!requested || !latest) throw this.notFound();
            const head = dto.assessment_id
              ? await tx.performance_assessments.findFirst({
                  where: {
                    ...scope,
                    id: dto.assessment_id,
                    staff_id: dto.staff_id,
                  },
                })
              : null;
            if (dto.assessment_id && !head) throw this.notFound();
            const sources = [];
            for (const source of dto.sources) {
              const current = await this.currentSourceVersion(
                tx,
                actor.tenantId,
                subject,
                source,
              );
              sources.push({
                ...source,
                current_version: current.version,
                verified: current.verified,
              });
            }
            const plan = planAssessment({
              subject: {
                staff_id: subject.id,
                user_id: subject.user_id,
                organization_id: subject.organization_id,
              },
              assessor: {
                user_id: actor.userId,
                organization_ids: assessorLeaves,
              },
              purpose: dto.purpose,
              criteria: {
                id: requested.id,
                version: requested.version,
                current_version: latest.version,
                permitted_sources: requested.permitted_sources,
                codes: (
                  requested.criteria as unknown as { code: string }[]
                ).map((c) => c.code),
              },
              sources,
              ratings: dto.ratings,
              reasons: dto.reasons,
              expected_version: dto.expected_version,
              current_version: head?.current_version ?? 0,
              corrects_version: dto.corrects_version ?? null,
              declared_conflict: dto.declared_conflict === true,
            });
            // No rating, absence, health datum or model commits a pay, promotion,
            // discipline or termination effect (FR-013): a plan that ever carried
            // one is refused before anything is written.
            assertNoEmploymentEffect(plan.effects);
            let assessmentId: string;
            if (head) {
              await this.exactlyOne(
                tx.performance_assessments.updateMany({
                  where: {
                    ...scope,
                    id: head.id,
                    current_version: head.current_version,
                  },
                  data: { current_version: plan.version },
                }),
                WL_CODES.ASSESSMENT_STALE,
                'The assessment changed after you opened it.',
              );
              assessmentId = head.id;
            } else {
              assessmentId = (
                await tx.performance_assessments.create({
                  data: {
                    ...scope,
                    staff_id: subject.id,
                    subject_user_id: subject.user_id,
                    current_version: 1,
                  },
                })
              ).id;
            }
            await tx.performance_assessment_versions.create({
              data: {
                ...scope,
                assessment_id: assessmentId,
                staff_id: subject.id,
                subject_user_id: subject.user_id,
                version: plan.version,
                criteria_version_id: requested.id,
                assessor_user_id: actor.userId,
                purpose: dto.purpose,
                ratings: plan.ratings,
                reasons: plan.reasons,
                source_versions: plan.source_versions,
                conflict_check: plan.conflict_check,
                corrects_version: plan.corrects_version,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.audit(
              tx,
              actor,
              'assessment.recorded',
              'performance_assessment',
              assessmentId,
              {
                version: plan.version,
                criteria_version: plan.criteria_version,
                corrects: plan.corrects_version,
              },
            );
            return {
              assessment_id: assessmentId,
              version: plan.version,
              criteria_version: plan.criteria_version,
              source_versions: plan.source_versions,
              effects: plan.effects,
            };
          });
        return this.withReplay(attempt, async () => {
          const row =
            await this.prisma.performance_assessment_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
          return row
            ? {
                assessment_id: row.assessment_id,
                version: row.version,
                replayed: true,
              }
            : null;
        });
      },
      {
        stale: [
          WL_CODES.ASSESSMENT_STALE,
          'The assessment changed after you opened it.',
        ],
      },
    );
  }

  /** The employee (or the assessor) reads the latest version and its responses. */
  async getAssessment(actor: WlActor, assessmentId: string) {
    await this.admit(actor);
    return this.run(async () => {
      const head = await this.prisma.performance_assessments.findFirst({
        where: { id: assessmentId, tenant_id: actor.tenantId },
      });
      if (!head) throw this.notFound();
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: head.organization_id,
      };
      const version =
        await this.prisma.performance_assessment_versions.findFirst({
          where: {
            ...scope,
            assessment_id: head.id,
            version: head.current_version,
          },
        });
      if (!version) throw this.notFound();
      const criteria =
        await this.prisma.performance_criteria_versions.findFirst({
          where: { ...scope, id: version.criteria_version_id },
          select: { id: true, version: true },
        });
      const view = employeeAssessmentView(
        {
          version: version.version,
          criteria_id: criteria?.id ?? version.criteria_version_id,
          criteria_version: criteria?.version ?? 0,
          source_versions: (
            version.source_versions as unknown as {
              kind: string;
              id: string;
              version: number;
              verified?: boolean;
            }[]
          ).map((source) => ({
            ...source,
            verified: source.verified === true,
          })),
          ratings: version.ratings as Record<string, number | string>,
          reasons: version.reasons,
          corrects_version: version.corrects_version,
          conflict_check: { passed: true, checks: [] },
          effects: {
            pay: null,
            promotion: null,
            discipline: null,
            termination: null,
          },
          subject_user_id: version.subject_user_id,
          assessor_user_id: version.assessor_user_id,
        },
        actor.userId,
      );
      const responses = await this.prisma.performance_responses.findMany({
        where: { ...scope, assessment_id: head.id },
        select: {
          id: true,
          assessment_version: true,
          kind: true,
          body: true,
          created_at: true,
        },
        orderBy: { created_at: 'asc' },
        take: 50,
      });
      return {
        assessment_id: head.id,
        version: version.version,
        purpose: version.purpose,
        ...view,
        conflict_check:
          actor.userId === version.assessor_user_id
            ? version.conflict_check
            : undefined,
        responses,
      };
    });
  }

  /** Only the assessed employee responds, requests an accommodation or appeals. */
  async respondToAssessment(
    actor: WlActor,
    assessmentId: string,
    kind: 'RESPONSE' | 'ACCOMMODATION' | 'APPEAL',
    dto: AssessmentResponseDto | AssessmentAppealDto,
  ) {
    await this.admit(actor);
    return this.run(async () => {
      const head = await this.prisma.performance_assessments.findFirst({
        where: { id: assessmentId, tenant_id: actor.tenantId },
      });
      if (!head || head.subject_user_id !== actor.userId) throw this.notFound();
      if (dto.assessment_version > head.current_version) throw this.notFound();
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: head.organization_id,
      };
      const digest = requestDigest({
        op: 'assessment.respond',
        assessmentId,
        kind,
        ...withoutIntent(dto),
      });
      const attempt = () =>
        this.prisma.$transaction(async (tx) => {
          const prior = await tx.performance_responses.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          if (prior) {
            classifyReplay(prior.request_digest, digest);
            return { id: prior.id, kind: prior.kind, replayed: true };
          }
          const row = await tx.performance_responses.create({
            data: {
              ...scope,
              assessment_id: head.id,
              assessment_version: dto.assessment_version,
              staff_id: head.staff_id,
              kind,
              body: dto.body,
              created_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.audit(
            tx,
            actor,
            kind === 'APPEAL' ? 'assessment.appealed' : 'assessment.responded',
            'performance_assessment',
            head.id,
            { assessment_version: dto.assessment_version, kind },
          );
          return {
            id: row.id,
            kind: row.kind,
            assessment_version: row.assessment_version,
          };
        });
      return this.withReplay(attempt, async () => {
        const row = await this.prisma.performance_responses.findFirst({
          where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        });
        return row ? { id: row.id, kind: row.kind, replayed: true } : null;
      });
    });
  }

  // ───────────────────────────────── payroll input ─────────────────────────────────

  /** Admit an approved, current timesheet version or leave decision into a cohort. */
  async admitPayrollTimeInput(actor: WlActor, dto: PayrollTimeInputDto) {
    await this.admit(actor);
    return this.run(
      async () => {
        const subject = await this.subjectOf(actor, dto.staff_id);
        await this.assertManages(actor, subject.organization_id, PAYROLL_ROLES);
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        const digest = requestDigest({
          op: 'payroll.input',
          ...withoutIntent(dto),
        });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.payroll_time_inputs.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return {
                id: prior.id,
                source_kind: prior.source_kind,
                replayed: true,
              };
            }
            const source = await this.payrollSource(tx, actor, subject, dto);
            const existing = await tx.payroll_time_inputs.findMany({
              where: {
                ...scope,
                cohort_id: dto.cohort_id,
                staff_id: dto.staff_id,
              },
              select: {
                id: true,
                cohort_id: true,
                staff_id: true,
                source_kind: true,
                adjusts_id: true,
              },
              take: 50,
            });
            const plan = planPayrollTimeInput({
              cohort_id: dto.cohort_id,
              staff_id: dto.staff_id,
              source,
              existing: existing.map((e) => ({
                ...e,
                source_kind: e.source_kind as 'TIMESHEET' | 'LEAVE',
              })),
              adjusts_id: dto.adjusts_id ?? null,
            });
            const row = await tx.payroll_time_inputs.create({
              data: {
                ...scope,
                staff_id: dto.staff_id,
                cohort_id: dto.cohort_id,
                source_kind: plan.source_kind,
                source_timesheet_version_id:
                  plan.source_kind === 'TIMESHEET' ? plan.source_id : null,
                source_leave_decision_id:
                  plan.source_kind === 'LEAVE' ? plan.source_id : null,
                unit: plan.unit,
                quantity: plan.quantity,
                adjusts_id: plan.adjusts_id,
                policy_ref: dto.policy_ref,
                created_by: actor.userId,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.audit(
              tx,
              actor,
              plan.is_adjustment
                ? 'payroll.input.adjusted'
                : 'payroll.input.admitted',
              'payroll_time_input',
              row.id,
              {
                cohort_id: dto.cohort_id,
                source_kind: plan.source_kind,
                adjusts: plan.adjusts_id,
              },
            );
            return {
              id: row.id,
              source_kind: plan.source_kind,
              source_id: plan.source_id,
              unit: plan.unit,
              quantity: plan.quantity,
              adjusts_id: plan.adjusts_id,
            };
          });
        return this.withReplay(attempt, async () => {
          const row = await this.prisma.payroll_time_inputs.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          return row
            ? { id: row.id, source_kind: row.source_kind, replayed: true }
            : null;
        });
      },
      {
        stale: [
          WL_CODES.PAYROLL_DUPLICATE,
          'This employee already has an input of this kind in the cohort.',
        ],
        check: [
          WL_CODES.PAYROLL_UNAPPROVED,
          'Only an approved, current source can enter payroll.',
        ],
      },
    );
  }

  private async payrollSource(
    tx: Tx,
    actor: WlActor,
    subject: Subject,
    dto: PayrollTimeInputDto,
  ): Promise<PayrollSource> {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: subject.organization_id,
      staff_id: subject.id,
    };
    if (dto.source_kind === 'TIMESHEET') {
      const version = await tx.timesheet_versions.findFirst({
        where: { ...scope, id: dto.source_id },
      });
      if (!version) throw this.notFound();
      const head = await tx.timesheets.findFirst({
        where: { id: version.timesheet_id, tenant_id: actor.tenantId },
        select: { current_version: true },
      });
      return {
        kind: 'TIMESHEET',
        id: version.id,
        state: version.state,
        staff_id: version.staff_id,
        superseded:
          version.version < (head?.current_version ?? version.version),
        quantity: String(
          approvedMinutesTotal(version.entries as unknown as TimesheetEntry[]),
        ),
        unit: 'MINUTES',
      };
    }
    const decision = await tx.leave_decisions.findFirst({
      where: { ...scope, id: dto.source_id },
    });
    if (!decision) throw this.notFound();
    return {
      kind: 'LEAVE',
      id: decision.id,
      state: decision.decision,
      staff_id: decision.staff_id,
      superseded: await this.leaveDecisionSuperseded(
        tx,
        actor.tenantId,
        decision,
      ),
      quantity: decision.approved_days.toFixed(2),
      unit: 'DAYS',
    };
  }

  /**
   * A leave decision is payable only while the request still stands where the
   * decision left it: the head moved exactly one version (the one this decision
   * produced) and is still approved or partly approved. A later cancellation or
   * decision moves the head on, so the earlier decision can no longer be paid;
   * the correction is an attributable adjustment, not a second admission.
   */
  private async leaveDecisionSuperseded(
    tx: Tx,
    tenantId: string,
    decision: { leave_request_id: string; leave_request_version_id: string },
  ): Promise<boolean> {
    const decidedOn = await tx.leave_request_versions.findFirst({
      where: { tenant_id: tenantId, id: decision.leave_request_version_id },
      select: { version: true },
    });
    const head = await tx.staff_leave_requests.findFirst({
      where: { id: decision.leave_request_id, tenant_id: tenantId },
      select: { version: true, status: true },
    });
    if (!decidedOn || !head) return true;
    return (
      head.version !== decidedOn.version + 1 ||
      !PAYABLE_LEAVE_STATES.includes(head.status ?? '')
    );
  }
}
