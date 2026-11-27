import { ConflictException, PayloadTooLargeException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  appendMonotonicSample,
  decideAnswerSave,
  remainingMs,
  type LmsMonotonicSample,
} from '../common/graph-lms-quiz-journey-policy-helper';
import type { LmsAnswerStore } from './lms-quiz-journey-ports';
import {
  answerTooLarge,
  assertLmsSchoolInScope,
  attemptAlreadyFinal,
  attemptExpired,
  lmsQuizNotFound,
  parseQuestionSnapshot,
  sequenceGap,
} from './lms-quiz-journey.helper';
import {
  assertAttemptOwner,
  casAttempt,
  findCurrentRelationship,
  loadAttempt,
  loadPublication,
} from './lms-quiz-journey-attempt.helper';
import * as signals from './lms-quiz-journey-signals.helper';
import type {
  LmsQuizJourneyAnswerAckDto,
  LmsQuizJourneyAnswerDto,
} from './dto/lms-quiz-journey.dto';

function samplesOf(json: Prisma.JsonValue): LmsMonotonicSample[] {
  return Array.isArray(json) ? (json as unknown as LmsMonotonicSample[]) : [];
}

export async function saveLmsAnswer(
  prisma: PrismaService,
  answers: LmsAnswerStore,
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
  return prisma.$transaction(async (tx) => {
    const attempt = await loadAttempt(tx, tenantId, organizationId, attemptId);
    await assertAttemptOwner(tx, tenantId, organizationId, userId, attempt);
    const publication = await loadPublication(
      tx,
      tenantId,
      organizationId,
      attempt.publication_id,
    );
    if (
      !parseQuestionSnapshot(publication.question_snapshot).some(
        (q) => q.question_id === questionId,
      )
    ) {
      throw lmsQuizNotFound();
    }
    const serverNow = new Date();
    const scopeRef = { tenantId, organizationId };
    const ack = (
      outcome: 'saved' | 'replayed',
    ): LmsQuizJourneyAnswerAckDto => ({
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
    const entry = {
      attemptId,
      questionId,
      sequence: dto.sequence,
      response: dto.response,
      receivedAt: serverNow,
    };
    if (decision.kind === 'replay') {
      const replayed = await answers.save(tx, scopeRef, entry);
      if (replayed.kind === 'conflict') {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          message:
            'This save sequence was already used for a different answer.',
        });
      }
      return ack('replayed');
    }
    if (decision.kind === 'final') throw attemptAlreadyFinal(attempt.status);
    if (decision.kind === 'expired') {
      signals.signalDeadlineConflict(
        attempt.publication_id,
        attempt.id,
        'save_after_deadline',
      );
      throw attemptExpired();
    }
    if (decision.kind === 'gap') {
      signals.signalAnswerSaveGap(
        attempt.id,
        attempt.last_sequence,
        dto.sequence,
      );
      throw sequenceGap(decision.expectedSequence);
    }
    const relationship = await findCurrentRelationship(
      tx,
      tenantId,
      organizationId,
      attempt.learner_id,
      publication.class_section_id,
    );
    if (!relationship) {
      throw new DomainException(
        ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED,
        'This attempt is not authorized.',
        {
          reason: 'RELATIONSHIP_NOT_CURRENT',
        },
      );
    }
    await answers.save(tx, scopeRef, entry);
    signals.signalSaveClockOffset(
      attempt.server_started_at,
      serverNow,
      dto.client_elapsed_ms,
    );
    const samples =
      dto.client_elapsed_ms === undefined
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
