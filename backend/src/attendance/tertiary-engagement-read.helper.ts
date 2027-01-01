import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { engagementPublishable } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import type { TertiaryEngagementQueryDto } from './dto/tertiary-engagement.dto';
import {
  tertiaryCursorArgs,
  tertiaryPage,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import {
  loadApprovedRule,
  parseEngagementModel,
} from './tertiary-policy-rules.helper';

/** Stored JSON is not a public projection. Never forward learner fields or
 * totals from which a withheld breakdown could be recovered. */
function publicIndicator(value: Prisma.JsonValue): Prisma.JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { measured: false };
  }
  if (value.measured === undefined && value.band === 'review') {
    return { band: 'review' };
  }
  const count = (n: unknown): n is number =>
    typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  if (value.measured !== true || !count(value.sessions)) {
    return { measured: false };
  }
  const withheld = value.states_withheld !== false;
  return {
    measured: true,
    sessions: value.sessions,
    states_withheld: withheld,
    ...(!withheld && count(value.recorded_marks)
      ? { recorded_marks: value.recorded_marks }
      : {}),
  };
}

/**
 * The school's stored indicators under one published definition. The caller has
 * already decided who may read; this reads only the actor's school, never a
 * learner row, and orders by creation, never by a measured value.
 */
export async function readEngagement(
  prisma: Pick<
    PrismaService,
    'tertiary_attendance_policy_rules' | 'engagement_indicators'
  >,
  actor: Pick<TertiaryActor, 'tenantId' | 'organizationId'>,
  query: TertiaryEngagementQueryDto,
  now: Date,
) {
  const limit = query.limit ?? 25;
  const model = parseEngagementModel(
    await loadApprovedRule(
      prisma,
      actor,
      'ENGAGEMENT_MODEL',
      query.model_rule_id,
      now,
    ),
  );
  if (!model) {
    return {
      model: null,
      data: [],
      meta: { limit, hasMore: false, nextCursor: null },
      decides_academic_consequence: false as const,
    };
  }
  const rows = await prisma.engagement_indicators.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      model_rule_id: query.model_rule_id,
      ...(query.cohort_key ? { cohort_key: query.cohort_key } : {}),
    },
    select: {
      id: true,
      cohort_key: true,
      cohort_size: true,
      source_complete: true,
      indicator: true,
      interpretation: true,
      contestation_state: true,
    },
    ...tertiaryCursorArgs(limit, query.cursor),
    take: limit + 1,
  });
  const page = tertiaryPage(rows, limit);
  return {
    model: { model_version: model.modelVersion, purpose: model.purpose },
    data: page.data.map((row) => {
      const verdict = engagementPublishable(model, {
        size: row.cohort_size,
        sourceComplete: row.source_complete,
      });
      return {
        id: row.id,
        cohort_key: row.cohort_key,
        cohort_size: row.cohort_size,
        source_complete: row.source_complete,
        published: verdict.publish,
        indicator: verdict.publish ? publicIndicator(row.indicator) : null,
        interpretation: verdict.publish ? row.interpretation : null,
        suppression: verdict.publish ? null : verdict.suppression,
        human_review: verdict.publish ? false : verdict.humanReview,
        contestation_state: row.contestation_state,
      };
    }),
    meta: page.meta,
    decides_academic_consequence: false as const,
  };
}
