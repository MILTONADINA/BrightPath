import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  decideSubmit,
  type LmsAttemptStatus,
} from '../common/graph-lms-quiz-journey-policy-helper';
import {
  LMS_ANSWER_STORE,
  type LmsAnswerStore,
} from './lms-quiz-journey-ports';
import {
  assertLmsSchoolInScope,
  attemptAlreadyFinal,
  lmsRequestDigest,
  toAttemptDto,
} from './lms-quiz-journey.helper';
import {
  assertAttemptOwner,
  finalizeAttempt,
  loadAttempt,
} from './lms-quiz-journey-attempt.helper';
import * as signals from './lms-quiz-journey-signals.helper';
import type {
  LmsQuizJourneyAnswerAckDto,
  LmsQuizJourneyAnswerDto,
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneySubmitDto,
} from './dto/lms-quiz-journey.dto';
import { saveLmsAnswer } from './lms-quiz-journey-answer-save.helper';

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
    return saveLmsAnswer(
      this.prisma,
      this.answers,
      userId,
      attemptId,
      questionId,
      dto,
      scope,
      tenantId,
    );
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
      const attempt = await loadAttempt(
        tx,
        tenantId,
        organizationId,
        attemptId,
      );
      await assertAttemptOwner(
        tx,
        tenantId,
        organizationId,
        userId,
        attempt,
        'lms.attempt.submit',
      );
      const timing = await tx.lms_attempt_timing.findFirst({
        where: {
          id: attempt.id,
          tenant_id: tenantId,
          organization_id: organizationId,
        },
        select: { submit_intent_id: true },
      });
      const serverNow = new Date();
      if (timing?.submit_intent_id === dto.intent_id)
        return toAttemptDto(attempt, serverNow);
      const decision = decideSubmit({
        status: attempt.status as LmsAttemptStatus,
        serverNow,
        deadline: attempt.server_deadline_at,
        acknowledgedAnswers: attempt.last_sequence,
      });
      if (decision.kind === 'existing')
        throw attemptAlreadyFinal(decision.status);
      const fromDeadline = decision.finalAt.getTime() !== serverNow.getTime();
      signals.signalSubmitClockOffset(serverNow, dto.client_reported_at);
      if (fromDeadline)
        signals.signalDeadlineConflict(
          attempt.publication_id,
          attempt.id,
          'submit_after_deadline',
        );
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
              digest: lmsRequestDigest({
                op: 'lms.attempt.submit',
                attemptId,
                intent: dto.intent_id,
              }),
            }
          : undefined,
      });
      const after = await loadAttempt(tx, tenantId, organizationId, attempt.id);
      return toAttemptDto(after, serverNow);
    });
  }
}
