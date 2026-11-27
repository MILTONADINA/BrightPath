import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  decideSubmit,
  isFinalAttemptStatus,
  type LmsAttemptStatus,
} from '../common/graph-lms-quiz-journey-policy-helper';
import { LMS_QUIZ_CAPABILITY_GRANTS, type LmsQuizCapabilityGrants } from './lms-quiz-journey-ports';
import {
  assertLmsSchoolInScope,
  assertSameIntentDigest,
  attemptAlreadyFinal,
  lmsRequestDigest,
  toAttemptDto,
  writeLmsQuizAudit,
} from './lms-quiz-journey.helper';
import {
  assertStaffAuthority,
  casAttempt,
  finalizeAttempt,
  loadAttempt,
  loadPublication,
} from './lms-quiz-journey-attempt.helper';
import { signalIfIndeterminate, signalIfPastDeadline } from './lms-quiz-journey-signals.helper';
import type {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyExtensionDto,
  LmsQuizJourneyReconcileDto,
} from './dto/lms-quiz-journey.dto';

/**
 * FR-002 staff recovery routes: a reasoned, attributed accommodation extension (the deadline
 * moves only by this record; time never pauses) and reconciliation of an expired or
 * indeterminate attempt to its original identity with answers preserved.
 */
@Injectable()
export class LmsQuizJourneyStaffService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS) private readonly grants: LmsQuizCapabilityGrants,
  ) {}

  async extend(
    actorId: string,
    attemptId: string,
    dto: LmsQuizJourneyExtensionDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    const organizationId = dto.organization_id;
    assertLmsSchoolInScope(scope, organizationId);
    const digest = lmsRequestDigest({
      op: 'lms.attempt.extend', actorId, attemptId, seconds: dto.extra_seconds,
      reason: dto.reason, accommodation: dto.accommodation_version_id,
    });
    return this.prisma.$transaction(async (tx) => {
      const attempt = await loadAttempt(tx, tenantId, organizationId, attemptId);
      const publication = await loadPublication(tx, tenantId, organizationId, attempt.publication_id);
      await assertStaffAuthority(tx, this.grants, 'lms.attempt.extend', tenantId, organizationId, actorId, publication);
      const replay = await tx.lms_attempt_extensions.findFirst({
        where: { tenant_id: tenantId, organization_id: organizationId, intent_id: dto.intent_id },
        select: { attempt_id: true, request_digest: true },
      });
      if (replay) {
        assertSameIntentDigest(replay.request_digest, digest);
        return toAttemptDto(attempt, new Date());
      }
      if (isFinalAttemptStatus(attempt.status)) throw attemptAlreadyFinal(attempt.status);
      signalIfPastDeadline(attempt, new Date(), 'extension_after_deadline');
      const extension = await tx.lms_attempt_extensions.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          attempt_id: attempt.id,
          extra_seconds: dto.extra_seconds,
          reason: dto.reason,
          accommodation_version_id: dto.accommodation_version_id ?? null,
          granted_by: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await casAttempt(tx, tenantId, organizationId, attempt, {
        server_deadline_at: new Date(attempt.server_deadline_at.getTime() + dto.extra_seconds * 1000),
        extension_seconds_total: attempt.extension_seconds_total + dto.extra_seconds,
      });
      await writeLmsQuizAudit(tx, tenantId, actorId, 'lms.attempt.extension_granted', 'lms_attempt', attempt.id, {
        extension_id: extension.id,
        extra_seconds: dto.extra_seconds,
      });
      return toAttemptDto(await loadAttempt(tx, tenantId, organizationId, attempt.id), new Date());
    });
  }

  async reconcile(
    actorId: string,
    attemptId: string,
    dto: LmsQuizJourneyReconcileDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    const organizationId = dto.organization_id;
    assertLmsSchoolInScope(scope, organizationId);
    const digest = lmsRequestDigest({ op: 'lms.attempt.reconcile', actorId, attemptId });
    return this.prisma.$transaction(async (tx) => {
      const attempt = await loadAttempt(tx, tenantId, organizationId, attemptId);
      const publication = await loadPublication(tx, tenantId, organizationId, attempt.publication_id);
      await assertStaffAuthority(tx, this.grants, 'lms.attempt.reconcile', tenantId, organizationId, actorId, publication);
      const replay = await tx.lms_attempt_reconciliations.findFirst({
        where: { tenant_id: tenantId, organization_id: organizationId, intent_id: dto.intent_id },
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
            tenant_id: tenantId, organization_id: organizationId, attempt_id: attempt.id,
            case_kind: 'duplicate', outcome: 'unchanged', final_status: decision.status,
            actor_id: actorId, intent_id: dto.intent_id, request_digest: digest,
          },
        });
        await writeLmsQuizAudit(tx, tenantId, actorId, 'lms.attempt.reconciled', 'lms_attempt', attempt.id, {
          outcome: 'unchanged',
        });
        return toAttemptDto(attempt, serverNow);
      }
      if (decision.status === 'submitted') {
        throw new DomainException(ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED, 'The attempt is still open.', {
          reason: 'ATTEMPT_STILL_OPEN',
        });
      }
      signalIfIndeterminate(attempt, serverNow, 'reconciled');
      await finalizeAttempt(tx, {
        tenantId, organizationId, actorId, attempt,
        status: decision.status,
        finalAt: decision.finalAt,
        source: 'deadline',
        receiptId: randomUUID(),
        reconciliation: { caseKind: 'expiry', intentId: dto.intent_id, digest },
      });
      return toAttemptDto(await loadAttempt(tx, tenantId, organizationId, attempt.id), serverNow);
    });
  }
}
