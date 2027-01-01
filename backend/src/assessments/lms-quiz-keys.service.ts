import { releaseOnStepUp } from '../common/errors/step-up-refusal.exception';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsQuizCapability } from '../common/capabilities/lms-quiz-model.capabilities';
import {
  LMS_QUIZ_CAPABILITY_GRANTS,
  type LmsQuizCapabilityGrantPort,
} from './lms-quiz-model-ports';
import {
  loadScopedQuiz,
  quizCapabilityDenied,
  quizSchool,
  requireQuizCapability,
  resolveQuizTenant,
  writeQuizAudit,
  type QuizScope,
} from './lms-quiz-model.helper';
import type { LmsQuizKeyWriteDto } from './dto/lms-quiz-model.dto';
import { writeScopedQuizKey } from './lms-quiz-keys-write.helper';

/**
 * BPB-LMS-QUIZ-MODEL protected key/rubric partition (FR-004, US-71.3).
 *
 * Writes and reads require their own capability in the quiz's school (no role
 * label grants it), every access is audited in the same transaction, a read
 * requires a stated purpose, and a write response never echoes the key. Keys
 * live only in lms_question_keys and no learner query ever joins it.
 */
@Injectable()
export class LmsQuizKeysService {
  private readonly logger = new Logger('LmsQuizKeys');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS)
    private readonly grants: LmsQuizCapabilityGrantPort,
  ) {}

  private async examinerScope(
    userId: string,
    quizId: string,
    capability: LmsQuizCapability,
  ): Promise<QuizScope> {
    const tenantId = await resolveQuizTenant(this.prisma, userId);
    const organizationId = await quizSchool(this.prisma, tenantId, quizId);
    const signal = 'answer_key_access_denied';
    // An absent quiz is refused as one the caller cannot examine.
    if (!organizationId) throw quizCapabilityDenied(capability, signal);
    await requireQuizCapability(
      this.grants,
      { tenantId, organizationId },
      userId,
      capability,
      signal,
    );
    return { tenantId, organizationId, userId };
  }

  private async scopedQuestion(
    scope: QuizScope,
    quizId: string,
    questionId: string,
  ) {
    const quiz = await loadScopedQuiz(this.prisma, scope, quizId);
    const question = await this.prisma.lms_questions.findFirst({
      where: {
        id: questionId,
        quiz_id: quiz.id,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    if (!question)
      throw new DomainException(
        ErrorCode.QUESTION_NOT_FOUND,
        'Question not found',
      );
    return question;
  }

  async writeKey(
    userId: string,
    quizId: string,
    questionId: string,
    dto: LmsQuizKeyWriteDto,
  ) {
    const scope = await this.examinerScope(
      userId,
      quizId,
      'lms.quiz.key.write',
    ).catch(releaseOnStepUp);
    const question = await this.scopedQuestion(scope, quizId, questionId);
    return writeScopedQuizKey(
      this.prisma,
      this.logger,
      scope,
      question,
      userId,
      dto,
    );
  }

  async readKey(
    userId: string,
    quizId: string,
    questionId: string,
    purpose: string,
  ) {
    const scope = await this.examinerScope(userId, quizId, 'lms.quiz.key.read');
    const question = await this.scopedQuestion(scope, quizId, questionId);
    return this.prisma.$transaction(async (tx) => {
      const key = await tx.lms_question_keys.findFirst({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          question_id: question.id,
          version_no: question.version_no,
        },
      });
      if (!key)
        throw new DomainException(
          ErrorCode.QUESTION_NOT_FOUND,
          'Key not found',
        );
      await writeQuizAudit(
        tx,
        scope,
        'quiz.key_read',
        'lms_question_key',
        key.id,
        purpose,
      );
      return {
        question_id: question.id,
        version_no: key.version_no,
        key_payload: key.key_payload,
        rubric_ref: key.rubric_ref,
        purpose,
      };
    });
  }
}
