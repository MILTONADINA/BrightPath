import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { engagementPublishable } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryEngagementQueryDto } from './dto/tertiary-engagement.dto';
import {
  requireTertiaryCapabilityOpaque,
  tertiaryCursorArgs,
  tertiaryPage,
  withTertiarySchema,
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
 * FR-006 / US-86.5: engagement indicators are a separate analytics product,
 * never an attendance report or decision input. Without an approved model no
 * row is returned at all; under approval each row is published only at or
 * above the model's own minimum cohort with complete sources and valid bias
 * evidence, otherwise it is suppressed and routed to human review. The legacy
 * school at-risk indicator (analytics module) is not read here.
 */
@Injectable()
export class TertiaryEngagementService {
  constructor(private readonly prisma: PrismaService) {}

  list(
    actor: TertiaryActor,
    query: TertiaryEngagementQueryDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.analytics.engagement.read',
        now,
      );
      const limit = query.limit ?? 25;
      const model = parseEngagementModel(
        await loadApprovedRule(
          this.prisma,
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
      const rows = await this.prisma.engagement_indicators.findMany({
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
    });
  }
}
