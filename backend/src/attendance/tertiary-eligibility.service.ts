import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  eligibilityDecisionAdmissible,
  percentageCreatesNothing,
  projectionNumerator,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  TertiaryAttendanceDecisionPageQueryDto,
  TertiaryProjectionQueryDto,
  TertiaryRecordEligibilityDecisionDto,
} from './dto/tertiary-attendance-decisions.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  requireTertiaryCapabilityOpaque,
  rethrowTertiaryUnique,
  tertiaryCursorArgs,
  tertiaryNotFound,
  tertiaryPage,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import {
  assertChainBase,
  assertDecisionShape,
  decisionRefusal,
  ELIGIBILITY_DECISION_SELECT,
  toEligibilityDecisionView,
} from './tertiary-eligibility-record.helper';
import { loadApprovedRule, parseEligibilityRule } from './tertiary-policy-rules.helper';

/**
 * FR-001 / US-86.1: attendance projection reads and eligibility decisions.
 * A projection creates nothing; a decision is recorded only by a capability
 * holder under an approved rule with a current projection, and an override or
 * correction is a new linked version (append-only chain).
 */
@Injectable()
export class TertiaryEligibilityService {
  constructor(private readonly prisma: PrismaService) {}

  projection(actor: TertiaryActor, query: TertiaryProjectionQueryDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma, actor, 'tertiary.attendance.projection.read', now,
      );
      const projection = await computeTertiaryProjection(
        this.prisma, actor, query.learner_id, query.cohort_id,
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

  record(actor: TertiaryActor, dto: TertiaryRecordEligibilityDecisionDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma, actor, 'tertiary.attendance.eligibility.decide', now,
      );
      const digest = tertiaryRequestDigest(dto);
      const replay = replayOrConflict(
        await this.prisma.attendance_eligibility_decisions.findFirst({
          where: { tenant_id: actor.tenantId, organization_id: actor.organizationId, intent_id: dto.intent_id },
          select: { ...ELIGIBILITY_DECISION_SELECT, request_digest: true },
        }),
        digest,
      );
      if (replay) {
        const { request_digest: _digest, ...row } = replay;
        void _digest;
        return toEligibilityDecisionView(row);
      }
      assertDecisionShape(dto, now);
      const rule = parseEligibilityRule(
        await loadApprovedRule(this.prisma, actor, 'ELIGIBILITY', dto.rule_id, now),
      );
      const projection = await computeTertiaryProjection(
        this.prisma, actor, dto.learner_id, dto.cohort_id,
      );
      const verdict = eligibilityDecisionAdmissible({
        rule,
        projection,
        state: dto.state,
        reason: dto.reason,
        expectedProjectionVersion: dto.projection_version,
      });
      if (!verdict.ok) throw decisionRefusal(verdict.refusal);
      const chain = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        learner_id: dto.learner_id,
        exam_ref: dto.exam_ref,
        exam_version: dto.exam_version,
        rule_id: dto.rule_id,
      };
      try {
        const row = await this.prisma.$transaction(async (tx) => {
          const head = await tx.attendance_eligibility_decisions.findFirst({
            where: chain,
            orderBy: { version_no: 'desc' },
            select: { id: true, version_no: true },
          });
          assertChainBase(head, dto);
          const created = await tx.attendance_eligibility_decisions.create({
            data: {
              ...chain,
              cohort_id: dto.cohort_id,
              projection_version: projection.projectionVersion,
              numerator: projectionNumerator(projection, rule),
              denominator: projection.denominator,
              base_version: dto.base_version,
              version_no: dto.base_version + 1,
              state: dto.state,
              kind: dto.kind,
              reason: dto.reason,
              notice_reference: dto.notice_reference ?? null,
              appeal_window_ends: dto.appeal_window_ends ? new Date(dto.appeal_window_ends) : null,
              override_expires: dto.override_expires ? new Date(dto.override_expires) : null,
              supersedes_id: dto.supersedes_id ?? null,
              decided_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
            select: ELIGIBILITY_DECISION_SELECT,
          });
          await auditTertiary(tx, actor, 'tertiary.eligibility.decision.record', 'attendance_eligibility_decision', created.id, {
            state: created.state,
            kind: created.kind,
            version_no: created.version_no,
            supersedes_id: created.supersedes_id,
          });
          return created;
        });
        return toEligibilityDecisionView(row);
      } catch (error) {
        return rethrowTertiaryUnique(error, 'A concurrent decision already used this base version');
      }
    });
  }

  history(actor: TertiaryActor, decisionId: string, query: TertiaryAttendanceDecisionPageQueryDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma, actor, 'tertiary.attendance.eligibility.read', now,
      );
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const anchor = await this.prisma.attendance_eligibility_decisions.findFirst({
        where: { ...scope, id: decisionId },
        select: { learner_id: true, exam_ref: true, exam_version: true, rule_id: true },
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
      return { data: page.data.map(toEligibilityDecisionView), meta: page.meta };
    });
  }
}
