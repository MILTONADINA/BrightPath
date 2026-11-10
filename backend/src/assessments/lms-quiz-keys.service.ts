import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsQuizCapability } from '../common/capabilities/lms-quiz-model.capabilities';
import { LMS_QUIZ_CAPABILITY_GRANTS, type LmsQuizCapabilityGrantPort } from './lms-quiz-model-ports';
import {
  loadScopedQuiz,
  isUniqueViolation,
  requireQuizCapability,
  resolveQuizTenant,
  writeQuizAudit,
  type QuizScope,
} from './lms-quiz-model.helper';
import { validateKeyPayload } from './lms-quiz-key-answer-schema.helper';
import type { LmsQuestionType } from './lms-quiz-question-schema.helper';
import type { LmsQuizKeyWriteDto } from './dto/lms-quiz-model.dto';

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
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS) private readonly grants: LmsQuizCapabilityGrantPort,
  ) {}

  private async examinerScope(userId: string, capability: LmsQuizCapability): Promise<QuizScope> {
    const tenantId = await resolveQuizTenant(this.prisma, userId);
    const organizationId = await requireQuizCapability(
      this.grants,
      tenantId,
      userId,
      capability,
      'answer_key_access_denied',
    );
    return { tenantId, organizationId, userId };
  }

  private async scopedQuestion(scope: QuizScope, quizId: string, questionId: string) {
    const quiz = await loadScopedQuiz(this.prisma, scope, quizId);
    const question = await this.prisma.lms_questions.findFirst({
      where: {
        id: questionId,
        quiz_id: quiz.id,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    if (!question) throw new DomainException(ErrorCode.QUESTION_NOT_FOUND, 'Question not found');
    return question;
  }

  async writeKey(userId: string, quizId: string, questionId: string, dto: LmsQuizKeyWriteDto) {
    const scope = await this.examinerScope(userId, 'lms.quiz.key.write');
    const question = await this.scopedQuestion(scope, quizId, questionId);
    const ack = { question_id: question.id, version_no: question.version_no, written: true };
    const existing = await this.prisma.lms_question_keys.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        question_id: question.id,
        version_no: question.version_no,
      },
      select: { intent_id: true },
    });
    if (existing) {
      if (existing.intent_id === dto.intent_id) return ack;
      throw new DomainException(ErrorCode.QUIZ_INTENT_CONFLICT, 'A key already exists for this question version');
    }
    const verdict = validateKeyPayload(
      question.question_type as LmsQuestionType,
      question.payload as Record<string, unknown>,
      dto.key_payload,
      dto.rubric_ref,
    );
    if (!verdict.ok) {
      this.logger.warn({ signal: 'question_schema_invalid', question_type: question.question_type, reason: verdict.reason });
      throw new DomainException(ErrorCode.QUESTION_SCHEMA_INVALID, 'Key does not match the question', {
        path: verdict.path,
        reason: verdict.reason,
      });
    }
    const written = await this.prisma.$transaction(async (tx) => {
      const key = await tx.lms_question_keys.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          quiz_id: question.quiz_id,
          question_id: question.id,
          version_no: question.version_no,
          key_payload: (dto.key_payload ?? {}) as Prisma.InputJsonValue,
          rubric_ref: dto.rubric_ref ?? null,
          written_by: userId,
          intent_id: dto.intent_id,
        },
        select: { id: true },
      });
      await writeQuizAudit(tx, scope, 'quiz.key_written', 'lms_question_key', key.id);
      return true;
    }).catch((error: unknown) => {
      if (isUniqueViolation(error)) return false;
      throw error;
    });
    if (written) return ack;
    // A concurrent writer won the (question, version) or intent key.
    const winner = await this.prisma.lms_question_keys.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, question_id: question.id, version_no: question.version_no },
      select: { intent_id: true },
    });
    if (winner?.intent_id === dto.intent_id) return ack;
    throw new DomainException(ErrorCode.QUIZ_INTENT_CONFLICT, 'A key already exists for this question version');
  }

  async readKey(userId: string, quizId: string, questionId: string, purpose: string) {
    const scope = await this.examinerScope(userId, 'lms.quiz.key.read');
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
      if (!key) throw new DomainException(ErrorCode.QUESTION_NOT_FOUND, 'Key not found');
      await writeQuizAudit(tx, scope, 'quiz.key_read', 'lms_question_key', key.id, purpose);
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
