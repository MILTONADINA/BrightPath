import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_QUIZ_AUTHORITY_VERSIONS,
  type LmsQuizAuthorityVersionPort,
} from './lms-quiz-model-ports';
import {
  attemptView,
  learnerAttemptProjection,
  learnerRelationshipVersion,
  loadOwnAttempt,
  resolveLearner,
} from './lms-quiz-attempt.helper';
import {
  allocateAttemptTx,
  saveAnswerTx,
} from './lms-quiz-attempt-write.helper';
import { finalizeAtDeadline } from './lms-quiz-attempt-lifecycle.helper';
import type {
  LmsQuizAnswerSaveDto,
  LmsQuizAttemptAllocateDto,
} from './dto/lms-quiz-model.dto';

/**
 * BPB-LMS-QUIZ-MODEL attempts (FR-007, FR-008, US-71.5): server-allocated
 * attempts within the allowance, versioned answer entries, and the learner's
 * own attempt read. The learner, tenant and school come from the caller's own
 * student record; a caller-chosen attempt number is ignored.
 */
@Injectable()
export class LmsQuizAttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_QUIZ_AUTHORITY_VERSIONS)
    private readonly versions: LmsQuizAuthorityVersionPort,
  ) {}

  async allocate(
    userId: string,
    quizId: string,
    dto: LmsQuizAttemptAllocateDto,
  ) {
    const learner = await resolveLearner(this.prisma, userId);
    const quiz = await this.prisma.lms_quizzes.findFirst({
      where: {
        id: quizId,
        tenant_id: learner.tenantId,
        organization_id: learner.organizationId,
        status: 'PUBLISHED',
      },
      select: { id: true, class_id: true, subject_id: true },
    });
    if (!quiz?.class_id || !quiz.subject_id) {
      throw new DomainException(ErrorCode.QUIZ_NOT_FOUND, 'Quiz not found');
    }
    const relationshipVersion = await learnerRelationshipVersion(
      this.prisma,
      this.versions,
      learner,
      {
        classId: quiz.class_id,
        subjectId: quiz.subject_id,
      },
    );
    if (relationshipVersion === null) {
      // A learner outside the audience sees the same answer as a missing quiz.
      throw new DomainException(ErrorCode.QUIZ_NOT_FOUND, 'Quiz not found');
    }
    const attempt = await allocateAttemptTx(
      this.prisma,
      learner,
      quiz.id,
      dto.intent_id,
      relationshipVersion,
    );
    return attemptView(attempt);
  }

  async saveAnswer(
    userId: string,
    attemptId: string,
    questionId: string,
    dto: LmsQuizAnswerSaveDto,
  ) {
    const learner = await resolveLearner(this.prisma, userId);
    const loaded = await loadOwnAttempt(this.prisma, learner, attemptId);
    // Deadline finalization runs before the save; a save after the server
    // deadline is then refused (ATTEMPT_NOT_ACTIVE), never dropped silently.
    const attempt = await finalizeAtDeadline(
      this.prisma,
      learner,
      loaded,
      new Date(),
    );
    return saveAnswerTx(this.prisma, learner, attempt, questionId, dto);
  }

  async getAttempt(userId: string, attemptId: string) {
    const learner = await resolveLearner(this.prisma, userId);
    const loaded = await loadOwnAttempt(this.prisma, learner, attemptId);
    const now = new Date();
    const attempt = await finalizeAtDeadline(this.prisma, learner, loaded, now);
    return learnerAttemptProjection(this.prisma, learner, attempt, now);
  }
}
