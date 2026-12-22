import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { TertiaryComputeEngagementDto } from './dto/tertiary-engagement.dto';
import {
  auditTertiary,
  requireTertiaryCapability,
  tertiaryNotFound,
  tertiaryPolicyMissing,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { canonicalJson } from './attendance-intent.helper';
import { recordedAttendance } from './tertiary-engagement-source.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import {
  databaseNow,
  lifecycleTransaction,
  lockSchool,
} from './tertiary-lifecycle.helper';
import {
  loadApprovedRule,
  parseEngagementModel,
} from './tertiary-policy-rules.helper';
import {
  ENGAGEMENT_COHORT_FLOOR,
  modelInterpretation,
} from './tertiary-rule-shape.helper';

const CAPABILITY = 'tertiary.analytics.engagement.read';

/**
 * SL-ENGAGE: derives one indicator per model and course from recorded
 * attendance. Where no figure may be shown, none is stored and a stale one is
 * removed; the indicator never decides an academic consequence.
 */
@Injectable()
export class TertiaryEngagementComputeService {
  constructor(private readonly prisma: PrismaService) {}

  compute(actor: TertiaryActor, dto: TertiaryComputeEngagementDto) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma,
        actor,
        CAPABILITY,
        new Date(),
      );
      return lifecycleTransaction(this.prisma, async (tx) => {
        await lockSchool(tx, actor);
        await recheckTertiaryCapability(tx, actor, CAPABILITY);
        const offering = await tx.$queryRaw<unknown[]>(Prisma.sql`
          SELECT id FROM public.course_offerings
          WHERE tenant_id = ${actor.tenantId}::uuid
            AND organization_id = ${actor.organizationId}::uuid
            AND id = ${dto.offering_id}::uuid`);
        if (offering.length !== 1) throw tertiaryNotFound();
        const row = await loadApprovedRule(
          tx,
          actor,
          'ENGAGEMENT_MODEL',
          dto.model_rule_id,
          await databaseNow(tx),
        );
        const model = parseEngagementModel(row);
        const interpretation = row && modelInterpretation(row.rule);
        if (!model || !interpretation)
          throw tertiaryPolicyMissing('engagement model');
        const key = {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
          model_rule_id: dto.model_rule_id,
          cohort_key: dto.offering_id,
        };
        const unavailable = async (reason: string) => {
          await tx.engagement_indicators.deleteMany({ where: key });
          return {
            availability: 'NOT_AVAILABLE' as const,
            indicator_id: null,
            reason,
          };
        };
        if (model.purposeWithdrawn || !model.biasEvidenceValid)
          return unavailable('MODEL_SUPPRESSED');
        const source = await recordedAttendance(tx, actor, dto.offering_id);
        if (source.learners === 0) return unavailable('NOT_RECORDED');
        if (
          source.learners <
          Math.max(ENGAGEMENT_COHORT_FLOOR, model.minimumCohort)
        )
          return unavailable('GROUP_TOO_SMALL');
        const computed = {
          cohort_size: source.learners,
          source_complete: source.missing === 0,
          indicator: {
            measured: true,
            sessions: source.sessions,
            recorded_marks: Object.values(source.byState).reduce(
              (total, n) => total + n,
              0,
            ),
            by_state: source.byState,
          },
          interpretation,
        };
        const stored = await tx.engagement_indicators.findFirst({
          where: key,
          select: {
            id: true,
            cohort_size: true,
            source_complete: true,
            indicator: true,
            interpretation: true,
          },
        });
        const available = (id: string) => ({
          availability: 'AVAILABLE' as const,
          indicator_id: id,
          reason: null,
        });
        const { id: storedId, ...before } = stored ?? { id: null };
        if (storedId && canonicalJson(before) === canonicalJson(computed))
          return available(storedId);
        const data = {
          ...computed,
          computed_by: actor.userId,
          intent_id: dto.intent_id,
        };
        const written = storedId
          ? await tx.engagement_indicators.update({
              where: { id: storedId, ...key },
              data,
              select: { id: true },
            })
          : await tx.engagement_indicators.create({
              data: { ...key, ...data, contestation_state: 'NONE' },
              select: { id: true },
            });
        await auditTertiary(
          tx,
          actor,
          'tertiary.engagement.compute',
          'engagement_indicator',
          written.id,
          { model_rule_id: dto.model_rule_id, offering_id: dto.offering_id },
        );
        return available(written.id);
      });
    });
  }
}
