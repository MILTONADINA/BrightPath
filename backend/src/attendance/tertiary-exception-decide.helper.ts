import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { exceptionAdmissible } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryDecideExceptionDto } from './dto/tertiary-exceptions-appeals.dto';
import {
  auditTertiary,
  holdsTertiaryCapability,
  replayOrConflict,
  tertiaryNotFound,
  tertiaryRequestDigest,
  tertiaryStateConflict,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import { loadApprovedRule } from './tertiary-policy-rules.helper';
import {
  EXCEPTION_SELECT,
  exceptionRefusal,
  toExceptionView,
} from './tertiary-exception-rules.helper';

/** FR-008 / US-86.7 exception decision (TertiaryExceptionsService.decide). */
export function decideException(
  prisma: PrismaService,
  actor: TertiaryActor,
  id: string,
  dto: TertiaryDecideExceptionDto,
  now: Date,
) {
  return withTertiarySchema(async () => {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const exception = await prisma.academic_exceptions.findFirst({
      where: { ...scope, id },
      select: {
        ...EXCEPTION_SELECT,
        decision_intent_id: true,
        decision_digest: true,
      },
    });
    if (!exception) throw tertiaryNotFound();
    const digest = tertiaryRequestDigest({ id, ...dto });
    if (exception.decision_intent_id === dto.intent_id) {
      replayOrConflict(
        { request_digest: exception.decision_digest ?? '' },
        digest,
      );
      return toExceptionView(exception);
    }
    const holds = await holdsTertiaryCapability(
      prisma,
      actor,
      'tertiary.attendance.exception.approve',
      now,
    );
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
        verdict.refusal === 'capability_missing' ||
        verdict.refusal === 'separation_of_duties';
      if (dto.outcome === 'APPROVED' || authorityRefusal)
        throw exceptionRefusal(verdict.refusal);
    }
    if (exception.state !== 'REQUESTED')
      throw tertiaryStateConflict('The exception was already decided');
    const ruleStillApproved = await loadApprovedRule(
      prisma,
      actor,
      'ELIGIBILITY',
      exception.rule_id,
      now,
    );
    const policyStillApproved = await loadApprovedRule(
      prisma,
      actor,
      'EXCEPTION',
      exception.exception_policy_id,
      now,
    );
    if (
      dto.outcome === 'APPROVED' &&
      (!ruleStillApproved || !policyStillApproved)
    ) {
      throw new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
        'The rule or exception policy this request was made under is no longer approved',
      );
    }
    const row = await prisma.$transaction(async (tx) => {
      await recheckTertiaryCapability(
        tx,
        actor,
        'tertiary.attendance.exception.approve',
      );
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
      if (updated.count !== 1)
        throw tertiaryStateConflict('The exception was already decided');
      if (dto.outcome === 'APPROVED' && exception.supersedes_id) {
        await tx.academic_exceptions.updateMany({
          where: { ...scope, id: exception.supersedes_id, state: 'APPROVED' },
          data: { state: 'SUPERSEDED' },
        });
      }
      await auditTertiary(
        tx,
        actor,
        'tertiary.exception.decide',
        'academic_exception',
        id,
        {
          outcome: dto.outcome,
          requested_by: exception.requested_by,
        },
      );
      return tx.academic_exceptions.findFirstOrThrow({
        where: { ...scope, id },
        select: EXCEPTION_SELECT,
      });
    });
    return toExceptionView(row);
  });
}
