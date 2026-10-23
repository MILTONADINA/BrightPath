import { assertSameLeaf } from './work-and-leave-leaf.helper';
import { readWorkLeaveSet } from './work-and-leave-complete-read.helper';
import type { work_schedule_versions } from '@prisma/client';
import {
  assertScheduleIsPlanOnly,
  classifyReplay,
  fromDbDate,
  planScheduleDraft,
  planSchedulePublish,
  requestDigest,
  toDbDate,
  WL_CODES,
} from '../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  MANAGER_ROLES,
  ScheduleDraftDto,
  SchedulePublishDto,
  type WlActor,
} from './dto/work-and-leave.dto';
import {
  scheduleView,
  withoutIntent,
  WlKernel,
} from './work-and-leave-kernel.helper';

/**
 * Work schedules (FR-003): planned work only. A schedule is never a clock event, timesheet, leave decision or payroll input, and publishing keeps the prior schedule for its dates.
 *
 * Part of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE). The rules live in
 * common/graph-work-and-leave-policy-helper.ts; this class resolves the
 * caller's scope through the shared kernel, runs each effect in ONE transaction
 * together with its audit fact, and turns refusals into the HTTP contract.
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS.
 */

export class WorkScheduleHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly k: WlKernel,
  ) {}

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
        const digest = requestDigest({
          op: 'schedule.draft',
          ...withoutIntent(dto),
        });
        const byIntent = async () => {
          const row = await this.prisma.work_schedule_versions.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          assertSameLeaf(row, scope.organization_id);
          return row;
        };
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.work_schedule_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            assertSameLeaf(prior, scope.organization_id);
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return { ...this.apiSchedule(prior), replayed: true };
            }
            const history = await readWorkLeaveSet(
              'work schedule history',
              200,
              (take) =>
                tx.work_schedule_versions.findMany({
                  where: { ...scope, staff_id: dto.staff_id },
                  orderBy: { version: 'desc' },
                  take,
                }),
            );
            const plan = planScheduleDraft(
              history.map((r) => scheduleView(r)),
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
                shifts: dto.shifts.map((shift) => ({ ...shift })),
                prior_version_id: plan.prior_version_id,
                created_by: actor.userId,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.k.audit(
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
        return this.k.withReplay(attempt, async () => {
          const row = await byIntent();
          if (row) classifyReplay(row.request_digest, digest);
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
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        const draft = await this.prisma.work_schedule_versions.findFirst({
          where: { id: scheduleId, tenant_id: actor.tenantId },
        });
        if (!draft) throw this.k.notFound();
        await this.k.assertManages(actor, draft.organization_id, MANAGER_ROLES);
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
          assertSameLeaf(row, draft.organization_id);
          if (!row) return null;
          classifyReplay(row.publish_digest, digest);
          return { ...this.apiSchedule(row), replayed: true };
        };
        // A lost-response retry is answered by what committed, even when the
        // employee has been transferred since (the replay is leaf-checked).
        const replay = await committed();
        if (replay) return replay;
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: draft.organization_id,
        };
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            // Publishing is forward-looking: a draft of a school the employee
            // has since left is answered like a missing one. Checked inside the
            // transaction (the database guard serialises it against a transfer).
            const stillHere = await tx.staff.findFirst({
              where: {
                id: draft.staff_id,
                tenant_id: actor.tenantId,
                organization_id: draft.organization_id,
                deleted_at: null,
              },
              select: { id: true },
            });
            if (!stillHere) throw this.k.notFound();
            const history = await readWorkLeaveSet(
              'work schedule history',
              200,
              (take) =>
                tx.work_schedule_versions.findMany({
                  where: { ...scope, staff_id: draft.staff_id },
                  orderBy: { version: 'desc' },
                  take,
                }),
            );
            const plan = planSchedulePublish(
              history.map((r) => scheduleView(r)),
              draft.version,
              { notice_ref: dto.notice_ref },
            );
            // A schedule is planned work: publishing creates no clock event,
            // timesheet, leave decision or payroll input (FR-003).
            assertScheduleIsPlanOnly(plan.side_effects);
            if (plan.close_prior) {
              await this.k.exactlyOne(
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
            await this.k.exactlyOne(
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
            await this.k.audit(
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
        // A concurrent publish of the same intent won: its commit is the answer.
        return this.k.withReplay(attempt, committed);
      },
      {
        overlap: [
          WL_CODES.SCHEDULE_OVERLAP,
          'This schedule overlaps the schedule in force.',
        ],
      },
    );
  }
}
