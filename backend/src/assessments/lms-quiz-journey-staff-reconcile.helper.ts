import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  decideSubmit,
  type LmsAttemptStatus,
} from '../common/graph-lms-quiz-journey-policy-helper';
import type { LmsQuizCapabilityGrants } from './lms-quiz-journey-ports';
import {
  assertLmsSchoolInScope,
  assertSameIntentDigest,
  lmsRequestDigest,
  toAttemptDto,
  writeLmsQuizAudit,
} from './lms-quiz-journey.helper';
import {
  assertStaffAuthority,
  finalizeAttempt,
  loadAttempt,
  loadPublication,
} from './lms-quiz-journey-attempt.helper';
import { signalIfIndeterminate } from './lms-quiz-journey-signals.helper';
import type {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyReconcileDto,
} from './dto/lms-quiz-journey.dto';

export async function reconcileLmsAttempt(
  prisma: PrismaService,
  grants: LmsQuizCapabilityGrants,
  actorId: string,
  attemptId: string,
  dto: LmsQuizJourneyReconcileDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Promise<LmsQuizJourneyAttemptDto> {
  const organizationId = dto.organization_id;
  assertLmsSchoolInScope(scope, organizationId);
  const digest = lmsRequestDigest({
    op: 'lms.attempt.reconcile',
    actorId,
    attemptId,
  });
  return prisma.$transaction(async (tx) => {
    const attempt = await loadAttempt(tx, tenantId, organizationId, attemptId);
    const publication = await loadPublication(
      tx,
      tenantId,
      organizationId,
      attempt.publication_id,
    );
    await assertStaffAuthority(
      tx,
      grants,
      'lms.attempt.reconcile',
      tenantId,
      organizationId,
      actorId,
      publication,
    );
    const replay = await tx.lms_attempt_reconciliations.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: dto.intent_id,
      },
      select: { request_digest: true },
    });
    const serverNow = new Date();
    if (replay) {
      assertSameIntentDigest(replay.request_digest, digest);
      return toAttemptDto(attempt, serverNow);
    }
    const decision = decideSubmit({
      status: attempt.status as LmsAttemptStatus,
      serverNow,
      deadline: attempt.server_deadline_at,
      acknowledgedAnswers: attempt.last_sequence,
    });
    if (decision.kind === 'existing') {
      await tx.lms_attempt_reconciliations.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          attempt_id: attempt.id,
          case_kind: 'duplicate',
          outcome: 'unchanged',
          final_status: decision.status,
          actor_id: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeLmsQuizAudit(
        tx,
        tenantId,
        actorId,
        'lms.attempt.reconciled',
        'lms_attempt',
        attempt.id,
        {
          outcome: 'unchanged',
        },
      );
      return toAttemptDto(attempt, serverNow);
    }
    if (decision.status === 'submitted') {
      throw new DomainException(
        ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED,
        'The attempt is still open.',
        {
          reason: 'ATTEMPT_STILL_OPEN',
        },
      );
    }
    signalIfIndeterminate(attempt, serverNow, 'reconciled');
    await finalizeAttempt(tx, {
      tenantId,
      organizationId,
      actorId,
      attempt,
      status: decision.status,
      finalAt: decision.finalAt,
      source: 'deadline',
      receiptId: randomUUID(),
      reconciliation: { caseKind: 'expiry', intentId: dto.intent_id, digest },
    });
    return toAttemptDto(
      await loadAttempt(tx, tenantId, organizationId, attempt.id),
      serverNow,
    );
  });
}
