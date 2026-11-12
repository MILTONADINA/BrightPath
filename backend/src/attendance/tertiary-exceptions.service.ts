import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { exceptionAdmissible } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  TertiaryDecideExceptionDto,
  TertiaryRequestExceptionDto,
} from './dto/tertiary-exceptions-appeals.dto';
import {
  auditTertiary,
  holdsTertiaryCapability,
  replayOrConflict,
  requireTertiaryCapability,
  tertiaryNotFound,
  tertiaryPolicyMissing,
  tertiaryRequestDigest,
  tertiaryStateConflict,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { assertLearnerInLeaf } from './tertiary-projection.helper';
import {
  loadApprovedRule,
  parseEligibilityRule,
  parseExceptionPolicy,
} from './tertiary-policy-rules.helper';
import {
  assertExceptionRequestWithinPolicy,
  EXCEPTION_SELECT,
  exceptionRefusal,
  toExceptionView,
} from './tertiary-exception-rules.helper';

/**
 * FR-008 / US-86.7: bounded, reasoned, expiring academic exceptions. Only a
 * separately granted capability approves; the requester never decides their
 * own request (also a database CHECK); approval binds the exact learner, exam
 * version and rule version; a stale rule or policy denies; supersession keeps
 * lineage. An administrator title alone grants nothing.
 */
@Injectable()
export class TertiaryExceptionsService {
  constructor(private readonly prisma: PrismaService) {}

  request(actor: TertiaryActor, dto: TertiaryRequestExceptionDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(this.prisma, actor, 'tertiary.attendance.exception.request', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const digest = tertiaryRequestDigest(dto);
      const replay = replayOrConflict(
        await this.prisma.academic_exceptions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { ...EXCEPTION_SELECT, request_digest: true },
        }),
        digest,
      );
      if (replay) return toExceptionView(replay);
      await assertLearnerInLeaf(this.prisma, actor, dto.learner_id);
      const rule = parseEligibilityRule(await loadApprovedRule(this.prisma, actor, 'ELIGIBILITY', dto.rule_id, now));
      const policy = parseExceptionPolicy(
        await loadApprovedRule(this.prisma, actor, 'EXCEPTION', dto.exception_policy_id, now),
      );
      if (!rule || !policy) throw tertiaryPolicyMissing('exception');
      assertExceptionRequestWithinPolicy(dto, policy, now);
      if (dto.supersedes_id) {
        const previous = await this.prisma.academic_exceptions.findFirst({
          where: { ...scope, id: dto.supersedes_id, learner_id: dto.learner_id, exam_ref: dto.exam_ref },
          select: { id: true },
        });
        if (!previous) throw tertiaryNotFound();
      }
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.academic_exceptions.create({
          data: {
            ...scope,
            learner_id: dto.learner_id,
            exam_ref: dto.exam_ref,
            exam_version: dto.exam_version,
            rule_id: dto.rule_id,
            exception_policy_id: dto.exception_policy_id,
            reason: dto.reason,
            evidence_refs: dto.evidence_refs,
            requested_by: actor.userId,
            state: 'REQUESTED',
            expires_at: new Date(dto.expires_at),
            supersedes_id: dto.supersedes_id ?? null,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: EXCEPTION_SELECT,
        });
        await auditTertiary(tx, actor, 'tertiary.exception.request', 'academic_exception', created.id, {
          learner_id: created.learner_id,
          exam_ref: created.exam_ref,
          exam_version: created.exam_version,
        });
        return created;
      });
      return toExceptionView(row);
    });
  }

  decide(actor: TertiaryActor, id: string, dto: TertiaryDecideExceptionDto, now = new Date()) {
    return withTertiarySchema(async () => {
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const exception = await this.prisma.academic_exceptions.findFirst({
        where: { ...scope, id },
        select: { ...EXCEPTION_SELECT, decision_intent_id: true, decision_digest: true },
      });
      if (!exception) throw tertiaryNotFound();
      const digest = tertiaryRequestDigest({ id, ...dto });
      if (exception.decision_intent_id === dto.intent_id) {
        replayOrConflict({ request_digest: exception.decision_digest ?? '' }, digest);
        return toExceptionView(exception);
      }
      const holds = await holdsTertiaryCapability(this.prisma, actor, 'tertiary.attendance.exception.approve', now);
      const verdict = exceptionAdmissible(
        {
          learnerId: exception.learner_id,
          examRef: exception.exam_ref,
          examVersion: exception.exam_version,
          ruleVersionId: exception.rule_id,
          requestedBy: exception.requested_by,
          reason: dto.reason,
          evidenceRefs: exception.evidence_refs,
          expiresAt: exception.expires_at,
        },
        { userId: actor.userId, holdsExceptionCapability: holds },
        now,
      );
      // A rejection needs only the capability and separation of duties; an
      // approval needs every condition (reason, evidence, unexpired, scope).
      if (!verdict.ok) {
        const authorityRefusal =
          verdict.refusal === 'capability_missing' || verdict.refusal === 'separation_of_duties';
        if (dto.outcome === 'APPROVED' || authorityRefusal) throw exceptionRefusal(verdict.refusal);
      }
      if (exception.state !== 'REQUESTED') throw tertiaryStateConflict('The exception was already decided');
      const ruleStillApproved = await loadApprovedRule(this.prisma, actor, 'ELIGIBILITY', exception.rule_id, now);
      const policyStillApproved = await loadApprovedRule(this.prisma, actor, 'EXCEPTION', exception.exception_policy_id, now);
      if (dto.outcome === 'APPROVED' && (!ruleStillApproved || !policyStillApproved)) {
        throw new DomainException(
          ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
          'The rule or exception policy this request was made under is no longer approved',
        );
      }
      const row = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.academic_exceptions.updateMany({
          where: { ...scope, id, state: 'REQUESTED' },
          data: {
            state: dto.outcome,
            approved_by: actor.userId,
            decided_at: now,
            decision_reason: dto.reason,
            decision_intent_id: dto.intent_id,
            decision_digest: digest,
          },
        });
        if (updated.count !== 1) throw tertiaryStateConflict('The exception was already decided');
        if (dto.outcome === 'APPROVED' && exception.supersedes_id) {
          await tx.academic_exceptions.updateMany({
            where: { ...scope, id: exception.supersedes_id, state: 'APPROVED' },
            data: { state: 'SUPERSEDED' },
          });
        }
        await auditTertiary(tx, actor, 'tertiary.exception.decide', 'academic_exception', id, {
          outcome: dto.outcome,
          requested_by: exception.requested_by,
        });
        return tx.academic_exceptions.findFirstOrThrow({ where: { ...scope, id }, select: EXCEPTION_SELECT });
      });
      return toExceptionView(row);
    });
  }
}
