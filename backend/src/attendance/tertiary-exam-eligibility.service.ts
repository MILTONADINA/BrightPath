import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  examEligibilityState,
  type TertiaryEligibilityState,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryExamEligibilityQueryDto } from './dto/tertiary-attendance-decisions.dto';
import {
  requireTertiaryCapabilityOpaque,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { assertLearnerInLeaf } from './tertiary-projection.helper';
import {
  loadApprovedRule,
  parseEligibilityRule,
} from './tertiary-policy-rules.helper';

/**
 * FR-007 / US-86.6: the exam-registration eligibility check consumed by
 * features 87/88. It evaluates only a committed decision under the exact exam
 * version and rule; it never reads a percentage. Missing rule or decision is
 * PENDING (never INELIGIBLE); an open appeal keeps APPEALED; a decision for
 * another exam version or rule answers 409 stale. An approved, unexpired
 * academic exception for exactly this learner, exam version and rule turns an
 * INELIGIBLE decision into OVERRIDDEN (FR-008); an expired one is ignored.
 */
@Injectable()
export class TertiaryExamEligibilityService {
  constructor(private readonly prisma: PrismaService) {}

  check(
    actor: TertiaryActor,
    examRef: string,
    query: TertiaryExamEligibilityQueryDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.attendance.eligibility.read',
        now,
      );
      await assertLearnerInLeaf(this.prisma, actor, query.learner_id);
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const rule = parseEligibilityRule(
        await loadApprovedRule(
          this.prisma,
          actor,
          'ELIGIBILITY',
          query.rule_id,
          now,
        ),
      );
      const decision =
        await this.prisma.attendance_eligibility_decisions.findFirst({
          where: {
            ...scope,
            learner_id: query.learner_id,
            exam_ref: examRef,
            rule_id: query.rule_id,
          },
          orderBy: [{ exam_version: 'desc' }, { version_no: 'desc' }],
          select: {
            id: true,
            state: true,
            exam_ref: true,
            exam_version: true,
            rule_id: true,
          },
        });
      const openAppeal = decision
        ? (await this.prisma.attendance_decision_appeals.findFirst({
            where: {
              ...scope,
              target_kind: 'ELIGIBILITY_DECISION',
              target_id: decision.id,
              status: 'OPEN',
            },
            select: { id: true },
          })) !== null
        : false;
      const verdict = examEligibilityState(
        decision
          ? {
              state: decision.state as TertiaryEligibilityState,
              ruleVersionId: decision.rule_id,
              examRef: decision.exam_ref,
              examVersion: decision.exam_version,
            }
          : null,
        rule,
        { examRef, examVersion: query.exam_version },
        openAppeal,
      );
      if (verdict.source === 'stale') {
        throw new DomainException(
          ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
          'The eligibility decision was made for another exam version; a current decision is required',
        );
      }
      let state: string = verdict.state;
      let source: string = verdict.source;
      let exceptionId: string | null = null;
      if (verdict.state === 'INELIGIBLE') {
        const exception = await this.prisma.academic_exceptions.findFirst({
          where: {
            ...scope,
            learner_id: query.learner_id,
            exam_ref: examRef,
            exam_version: query.exam_version,
            rule_id: query.rule_id,
            state: 'APPROVED',
            expires_at: { gt: now },
          },
          select: { id: true },
        });
        if (exception) {
          state = 'OVERRIDDEN';
          source = 'exception';
          exceptionId = exception.id;
        }
      }
      return {
        exam_ref: examRef,
        exam_version: query.exam_version,
        learner_id: query.learner_id,
        state,
        source,
        decision_id: decision?.id ?? null,
        exception_id: exceptionId,
      };
    });
  }
}
