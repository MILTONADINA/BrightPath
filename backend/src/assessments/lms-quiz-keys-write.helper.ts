import { Logger } from '@nestjs/common';
import type { Prisma, lms_questions } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isUniqueViolation,
  writeQuizAudit,
  type QuizScope,
} from './lms-quiz-model.helper';
import { validateKeyPayload } from './lms-quiz-key-answer-schema.helper';
import type { LmsQuestionType } from './lms-quiz-question-schema.helper';
import type { LmsQuizKeyWriteDto } from './dto/lms-quiz-model.dto';

export async function writeScopedQuizKey(
  prisma: PrismaService,
  logger: Logger,
  scope: QuizScope,
  question: lms_questions,
  userId: string,
  dto: LmsQuizKeyWriteDto,
) {
  const ack = {
    question_id: question.id,
    version_no: question.version_no,
    written: true,
  };
  const existing = await prisma.lms_question_keys.findFirst({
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
    throw new DomainException(
      ErrorCode.QUIZ_INTENT_CONFLICT,
      'A key already exists for this question version',
    );
  }
  const verdict = validateKeyPayload(
    question.question_type as LmsQuestionType,
    question.payload as Record<string, unknown>,
    dto.key_payload,
    dto.rubric_ref,
  );
  if (!verdict.ok) {
    logger.warn({
      signal: 'question_schema_invalid',
      question_type: question.question_type,
      reason: verdict.reason,
    });
    throw new DomainException(
      ErrorCode.QUESTION_SCHEMA_INVALID,
      'Key does not match the question',
      {
        path: verdict.path,
        reason: verdict.reason,
      },
    );
  }
  const written = await prisma
    .$transaction(async (tx) => {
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
      await writeQuizAudit(
        tx,
        scope,
        'quiz.key_written',
        'lms_question_key',
        key.id,
      );
      return true;
    })
    .catch((error: unknown) => {
      if (isUniqueViolation(error)) return false;
      throw error;
    });
  if (written) return ack;
  // A concurrent writer won the (question, version) or intent key.
  const winner = await prisma.lms_question_keys.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      question_id: question.id,
      version_no: question.version_no,
    },
    select: { intent_id: true },
  });
  if (winner?.intent_id === dto.intent_id) return ack;
  throw new DomainException(
    ErrorCode.QUIZ_INTENT_CONFLICT,
    'A key already exists for this question version',
  );
}
