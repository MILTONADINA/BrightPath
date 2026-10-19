import { assertSameLeaf } from './work-and-leave-leaf.helper';
import type { time_observations } from '@prisma/client';
import {
  admitCaptureChannel,
  classifyReplay,
  planManualObservation,
  requestDigest,
  WL_CODES,
} from '../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  MANAGER_ROLES,
  ManualEntryDto,
  refuseMonitoringFields,
  type WlActor,
} from './dto/work-and-leave.dto';
import { withoutIntent, WlKernel } from './work-and-leave-kernel.helper';

/**
 * Time observations (FR-004, FR-005): manual entry with its source, uncertainty and correction history. A missing or disputed observation is unresolved evidence, never absence.
 *
 * Part of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE). The rules live in
 * common/graph-work-and-leave-policy-helper.ts; this class resolves the
 * caller's scope through the shared kernel, runs each effect in ONE transaction
 * together with its audit fact, and turns refusals into the HTTP contract.
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS.
 */

export class TimeObservationHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly k: WlKernel,
  ) {}

  /** Manual time entry: who entered it, the source and the uncertainty. */
  async recordManualObservation(actor: WlActor, dto: ManualEntryDto) {
    await this.k.admit(actor);
    refuseMonitoringFields(dto);
    return this.k.run(
      async () => {
        const staffId =
          dto.staff_id ??
          (
            await this.prisma.staff.findFirst({
              where: {
                OR: [{ user_id: actor.userId }, { profile_id: actor.userId }],
                tenant_id: actor.tenantId,
                deleted_at: null,
              },
              select: { id: true },
            })
          )?.id;
        if (!staffId) throw this.k.notFound();
        const subject = await this.k.subjectOf(actor, staffId);
        await this.k.assertSelfOrManages(actor, subject, MANAGER_ROLES);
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
            assertSameLeaf(prior, scope.organization_id);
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
              if (!original) throw this.k.notFound();
              // Row lock on the original: concurrent corrections of it (with
              // different intents) queue here, and the loser's next statement
              // (READ COMMITTED) sees the winner's replacement and is refused
              // as already corrected instead of inserting a competing one.
              await tx.$queryRaw`SELECT id FROM public.time_observations WHERE id = ${original.id}::uuid AND tenant_id = ${actor.tenantId}::uuid AND organization_id = ${subject.organization_id}::uuid AND staff_id = ${staffId}::uuid FOR UPDATE`;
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
            await this.k.audit(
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
        return this.k.withReplay(attempt, async () => {
          const row = await this.prisma.time_observations.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          assertSameLeaf(row, scope.organization_id);
          if (row) classifyReplay(row.request_digest, digest);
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
}
