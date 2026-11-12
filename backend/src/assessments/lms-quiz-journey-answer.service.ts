import { ConflictException, Inject, Injectable, PayloadTooLargeException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  appendMonotonicSample,
  decideAnswerSave,
  decideSubmit,
  remainingMs,
  type LmsAttemptStatus,
  type LmsMonotonicSample,
} from '../common/graph-lms-quiz-journey-policy-helper';
import { LMS_ANSWER_STORE, type LmsAnswerStore } from './lms-quiz-journey-ports';
import {
  answerTooLarge,
  assertLmsSchoolInScope,
  attemptAlreadyFinal,
  attemptExpired,
  lmsQuizNotFound,
  lmsRequestDigest,
  parseQuestionSnapshot,
  sequenceGap,
  toAttemptDto,
} from './lms-quiz-journey.helper';
import {
  assertAttemptOwner,
  casAttempt,
  finalizeAttempt,
  findCurrentRelationship,
  loadAttempt,
  loadPublication,
} from './lms-quiz-journey-attempt.helper';
import * as signals from './lms-quiz-journey-signals.helper';
import type {
  LmsQuizJourneyAnswerAckDto,
  LmsQuizJourneyAnswerDto,
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneySubmitDto,
} from './dto/lms-quiz-journey.dto';

function samplesOf(json: Prisma.JsonValue): LmsMonotonicSample[] {
  return Array.isArray(json) ? (json as unknown as LmsMonotonicSample[]) : [];
}

/**
 * FR-002: sequence-checked idempotent answer saves until the authoritative deadline (O-70-2: no
 * post-deadline save), and idempotent submission with one final status and one receipt.
 */
@Injectable()
export class LmsQuizJourneyAnswerService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_ANSWER_STORE) private readonly answers: LmsAnswerStore,
  ) {}

  async save(
    userId: string,
    attemptId: string,
    questionId: string,
    dto: LmsQuizJourneyAnswerDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyAnswerAckDto> {
    const organizationId = dto.organization_id;
    assertLmsSchoolInScope(scope, organizationId);
    if (answerTooLarge(dto.response)) {
      throw new PayloadTooLargeException('An answer entry is at most 16 KiB.');
    }
    return this.prisma.$transaction(async (tx) => {
      const attempt = await loadAttempt(tx, tenantId, organizationId, attemptId);
      await assertAttemptOwner(tx, tenantId, organizationId, userId, attempt);
      const publication = await loadPublication(tx, tenantId, organizationId, attempt.publication_id);
      if (!parseQuestionSnapshot(publication.question_snapshot).some((q) => q.question_id === questionId)) {
        throw lmsQuizNotFound();
      }
      const serverNow = new Date();
      const scopeRef = { tenantId, organizationId };
      const ack = (outcome: 'saved' | 'replayed'): LmsQuizJourneyAnswerAckDto => ({
        attempt_id: attempt.id,
        sequence: dto.sequence,
        outcome,
        server_now: serverNow.toISOString(),
        deadline_at: attempt.server_deadline_at.toISOString(),
        remaining_ms: remainingMs(attempt.server_deadline_at, serverNow),
      });
      const decision = decideAnswerSave({
        status: attempt.status,
        serverNow,
        deadline: attempt.server_deadline_at,
        lastSequence: attempt.last_sequence,
        sequence: dto.sequence,
      });
      const entry = { attemptId, questionId, sequence: dto.sequence, response: dto.response, receivedAt: serverNow };
      if (decision.kind === 'replay') {
        const replayed = await this.answers.save(tx, scopeRef, entry);
        if (replayed.kind === 'conflict') {
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
            message: 'This save sequence was already used for a different answer.',
          });
        }
        return ack('replayed');
      }
      if (decision.kind === 'final') throw attemptAlreadyFinal(attempt.status);
      if (decision.kind === 'expired') {
        signals.signalDeadlineConflict(attempt.publication_id, attempt.id, 'save_after_deadline');
        throw attemptExpired();
      }
      if (decision.kind === 'gap') {
        signals.signalAnswerSaveGap(attempt.id, attempt.last_sequence, dto.sequence);
        throw sequenceGap(decision.expectedSequence);
      }
      const relationship = await findCurrentRelationship(
        tx, tenantId, organizationId, attempt.learner_id, publication.class_section_id,
      );
      if (!relationship) {
        throw new DomainException(ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED, 'This attempt is not authorized.', {
          reason: 'RELATIONSHIP_NOT_CURRENT',
        });
      }
      await this.answers.save(tx, scopeRef, entry);
      signals.signalSaveClockOffset(attempt.server_started_at, serverNow, dto.client_elapsed_ms);
      const samples = dto.client_elapsed_ms === undefined
        ? samplesOf(attempt.monotonic_samples)
        : appendMonotonicSample(samplesOf(attempt.monotonic_samples), {
            serverAt: serverNow.toISOString(),
            clientElapsedMs: dto.client_elapsed_ms,
          });
      await casAttempt(tx, tenantId, organizationId, attempt, {
        last_sequence: dto.sequence,
        monotonic_samples: samples as unknown as Prisma.InputJsonValue,
      });
      return ack('saved');
    });
  }

  async submit(
    userId: string,
    attemptId: string,
    dto: LmsQuizJourneySubmitDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<LmsQuizJourneyAttemptDto> {
    const organizationId = dto.organization_id;
    assertLmsSchoolInScope(scope, organizationId);
    return this.prisma.$transaction(async (tx) => {
      const attempt = await loadAttempt(tx, tenantId, organizationId, attemptId);
      await assertAttemptOwner(tx, tenantId, organizationId, userId, attempt, 'lms.attempt.submit');
      const timing = await tx.lms_attempt_timing.findFirst({
        where: { id: attempt.id, tenant_id: tenantId, organization_id: organizationId },
        select: { submit_intent_id: true },
      });
      const serverNow = new Date();
      if (timing?.submit_intent_id === dto.intent_id) return toAttemptDto(attempt, serverNow);
      const decision = decideSubmit({
        status: attempt.status as LmsAttemptStatus,
        serverNow,
        deadline: attempt.server_deadline_at,
        acknowledgedAnswers: attempt.last_sequence,
      });
      if (decision.kind === 'existing') throw attemptAlreadyFinal(decision.status);
      const fromDeadline = decision.finalAt.getTime() !== serverNow.getTime();
      signals.signalSubmitClockOffset(serverNow, dto.client_reported_at);
      if (fromDeadline) signals.signalDeadlineConflict(attempt.publication_id, attempt.id, 'submit_after_deadline');
      await finalizeAttempt(tx, {
        tenantId,
        organizationId,
        actorId: userId,
        attempt,
        status: decision.status,
        finalAt: decision.finalAt,
        source: fromDeadline ? 'deadline' : 'learner',
        receiptId: randomUUID(),
        submitIntentId: dto.intent_id,
        clientReportedAt: dto.client_reported_at,
        reconciliation: fromDeadline
          ? {
              caseKind: 'reconnect',
              intentId: dto.intent_id,
              digest: lmsRequestDigest({ op: 'lms.attempt.submit', attemptId, intent: dto.intent_id }),
            }
          : undefined,
      });
      const after = await loadAttempt(tx, tenantId, organizationId, attempt.id);
      return toAttemptDto(after, serverNow);
    });
  }
}
