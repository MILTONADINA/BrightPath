import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { percentageCreatesNothing } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  TertiaryAttendanceDecisionPageQueryDto,
  TertiaryProjectionQueryDto,
  TertiaryRecordEligibilityDecisionDto,
} from './dto/tertiary-attendance-decisions.dto';
import {
  requireTertiaryCapabilityOpaque,
  tertiaryCursorArgs,
  tertiaryNotFound,
  tertiaryPage,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import {
  ELIGIBILITY_DECISION_SELECT,
  toEligibilityDecisionView,
} from './tertiary-eligibility-record.helper';
import { recordEligibilityDecision } from './tertiary-eligibility-decide.helper';

/**
 * FR-001 / US-86.1: attendance projection reads and eligibility decisions.
 * A projection creates nothing; a decision is recorded only by a capability
 * holder under an approved rule with a current projection, and an override or
 * correction is a new linked version (append-only chain).
 */
@Injectable()
export class TertiaryEligibilityService {
  constructor(private readonly prisma: PrismaService) {}

  projection(
    actor: TertiaryActor,
    query: TertiaryProjectionQueryDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.attendance.projection.read',
        now,
      );
      const projection = await computeTertiaryProjection(
        this.prisma,
        actor,
        query.learner_id,
        query.cohort_id,
      );
      return {
        learner_id: query.learner_id,
        cohort_id: query.cohort_id,
        status_counts: projection.statusCounts,
        denominator: projection.denominator,
        is_complete: projection.isComplete,
        projection_version: projection.projectionVersion,
        signal: percentageCreatesNothing(projection, null).signal,
      };
    });
  }

  record(
    actor: TertiaryActor,
    dto: TertiaryRecordEligibilityDecisionDto,
    now = new Date(),
  ) {
    return recordEligibilityDecision(this.prisma, actor, dto, now);
  }

  history(
    actor: TertiaryActor,
    decisionId: string,
    query: TertiaryAttendanceDecisionPageQueryDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.attendance.eligibility.read',
        now,
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const anchor =
        await this.prisma.attendance_eligibility_decisions.findFirst({
          where: { ...scope, id: decisionId },
          select: {
            learner_id: true,
            exam_ref: true,
            exam_version: true,
            rule_id: true,
          },
        });
      if (!anchor) throw tertiaryNotFound();
      const limit = query.limit ?? 25;
      const rows = await this.prisma.attendance_eligibility_decisions.findMany({
        where: { ...scope, ...anchor },
        select: ELIGIBILITY_DECISION_SELECT,
        ...tertiaryCursorArgs(limit, query.cursor),
        take: limit + 1,
      });
      const page = tertiaryPage(rows, limit);
      return {
        data: page.data.map(toEligibilityDecisionView),
        meta: page.meta,
      };
    });
  }
}
