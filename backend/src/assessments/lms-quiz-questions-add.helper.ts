import { Logger } from '@nestjs/common';
import { Prisma, type lms_questions } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  intentReused,
  isUniqueViolation,
  pointsWire,
  writeQuizAudit,
} from './lms-quiz-model.helper';
import {
  authorizeAuthorForQuiz,
  type QuizAuthorDeps,
} from './lms-quiz-authority.helper';
import { assertQuestionAuthorable } from './lms-quiz-question-guard';
import { loadQuizQuestions } from './lms-quiz-version.helper';
import type { LmsQuizQuestionCreateDto } from './dto/lms-quiz-model.dto';

/** Author-facing question view. Keys are never part of a question row. */
export function questionAuthorView(q: lms_questions) {
  return {
    id: q.id,
    quiz_id: q.quiz_id,
    question_type: q.question_type,
    version_no: q.version_no,
    position: q.position,
    prompt: q.prompt,
    points: pointsWire(q.points),
    payload: q.payload,
    accessibility: q.accessibility,
    created_at: q.created_at.toISOString(),
  };
}

export async function addQuizQuestion(
  prisma: PrismaService,
  deps: QuizAuthorDeps,
  logger: Logger,
  userId: string,
  quizId: string,
  dto: LmsQuizQuestionCreateDto,
) {
  const { scope, quiz } = await authorizeAuthorForQuiz(deps, userId, quizId);
  if (quiz.status !== 'DRAFT')
    throw new DomainException(ErrorCode.QUIZ_NOT_DRAFT, 'Quiz is not a draft');
  const replay = await prisma.lms_questions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: dto.intent_id,
    },
  });
  const sameRequest = (row: lms_questions) =>
    row.quiz_id === quiz.id &&
    row.prompt === dto.prompt &&
    row.question_type === dto.question_type;
  if (replay)
    return sameRequest(replay) ? questionAuthorView(replay) : intentReused();
  const created = await prisma
    .$transaction(async (tx) => {
      const existing = await loadQuizQuestions(tx, scope, quiz.id);
      await assertQuestionAuthorable(tx, scope, quiz.id, dto, existing, logger);
      const question = await tx.lms_questions.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          quiz_id: quiz.id,
          question_type: dto.question_type,
          position:
            existing.reduce((max, q) => Math.max(max, q.position), 0) + 1,
          prompt: dto.prompt,
          points: new Prisma.Decimal(dto.points),
          payload: dto.payload as Prisma.InputJsonValue,
          accessibility: dto.accessibility as Prisma.InputJsonValue,
          created_by: userId,
          intent_id: dto.intent_id,
        },
      });
      if (dto.explanation) {
        await tx.lms_question_explanations.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            quiz_id: quiz.id,
            question_id: question.id,
            explanation: dto.explanation,
            written_by: userId,
            intent_id: dto.intent_id,
          },
        });
      }
      await writeQuizAudit(
        tx,
        scope,
        'quiz.question_added',
        'lms_question',
        question.id,
      );
      return question;
    })
    .catch(async (error: unknown) => {
      if (!isUniqueViolation(error)) throw error;
      const winner = await prisma.lms_questions.findFirst({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          intent_id: dto.intent_id,
        },
      });
      if (!winner) throw error;
      return winner;
    });
  return sameRequest(created) ? questionAuthorView(created) : intentReused();
}
