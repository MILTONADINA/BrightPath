import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma, type lms_questions } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { bindQuestionOrder } from '../common/graph-lms-quiz-model-policy-helper';
import {
  LMS_QUIZ_AUTHORITY_VERSIONS,
  LMS_QUIZ_CAPABILITY_GRANTS,
  type LmsQuizAuthorityVersionPort,
  type LmsQuizCapabilityGrantPort,
} from './lms-quiz-model-ports';
import { intentReused, isUniqueViolation, pointsWire, writeQuizAudit } from './lms-quiz-model.helper';
import { authorizeAuthorForQuiz, type QuizAuthorDeps } from './lms-quiz-authority.helper';
import { assertQuestionAuthorable } from './lms-quiz-question-guard';
import { createQuizVersion, loadQuizQuestions, versionView } from './lms-quiz-version.helper';
import type { LmsQuizQuestionCreateDto, LmsQuizReorderDto } from './dto/lms-quiz-model.dto';

/**
 * BPB-LMS-QUIZ-MODEL questions: add a typed question with exact points
 * (FR-003) and reorder (FR-006). A reorder on a draft moves positions; once a
 * version is published, a reorder creates the next immutable version and
 * every existing attempt keeps the version (and order) it started on.
 */
@Injectable()
export class LmsQuizQuestionsService {
  private readonly logger = new Logger('LmsQuizQuestions');
  private readonly deps: QuizAuthorDeps;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS) grants: LmsQuizCapabilityGrantPort,
    @Inject(LMS_QUIZ_AUTHORITY_VERSIONS) versions: LmsQuizAuthorityVersionPort,
  ) {
    this.deps = { prisma, grants, versions };
  }

  async addQuestion(userId: string, quizId: string, dto: LmsQuizQuestionCreateDto) {
    const { scope, quiz } = await authorizeAuthorForQuiz(this.deps, userId, quizId);
    if (quiz.status !== 'DRAFT') throw new DomainException(ErrorCode.QUIZ_NOT_DRAFT, 'Quiz is not a draft');
    const replay = await this.prisma.lms_questions.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, intent_id: dto.intent_id },
    });
    const sameRequest = (row: lms_questions) =>
      row.quiz_id === quiz.id && row.prompt === dto.prompt && row.question_type === dto.question_type;
    if (replay) return sameRequest(replay) ? questionAuthorView(replay) : intentReused();
    const created = await this.prisma.$transaction(async (tx) => {
      const existing = await loadQuizQuestions(tx, scope, quiz.id);
      await assertQuestionAuthorable(tx, scope, quiz.id, dto, existing, this.logger);
      const question = await tx.lms_questions.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          quiz_id: quiz.id,
          question_type: dto.question_type,
          position: existing.reduce((max, q) => Math.max(max, q.position), 0) + 1,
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
      await writeQuizAudit(tx, scope, 'quiz.question_added', 'lms_question', question.id);
      return question;
    }).catch(async (error: unknown) => {
      if (!isUniqueViolation(error)) throw error;
      const winner = await this.prisma.lms_questions.findFirst({
        where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, intent_id: dto.intent_id },
      });
      if (!winner) throw error;
      return winner;
    });
    return sameRequest(created) ? questionAuthorView(created) : intentReused();
  }

  async reorder(userId: string, quizId: string, dto: LmsQuizReorderDto) {
    const { scope, quiz } = await authorizeAuthorForQuiz(this.deps, userId, quizId);
    const replay = await this.prisma.lms_quiz_versions.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.quiz_id !== quiz.id) intentReused();
      return { status: quiz.status, version: versionView(replay) };
    }
    return this.prisma.$transaction(async (tx) => {
      const current = await loadQuizQuestions(tx, scope, quiz.id);
      const bound = bindQuestionOrder(dto.question_ids, current);
      if (!bound.ok) {
        throw new DomainException(ErrorCode.QUESTION_SCHEMA_INVALID, 'Invalid question order', {
          path: 'question_ids',
          reason: bound.reason,
        });
      }
      for (let i = 0; i < bound.order.length; i += 1) {
        await tx.lms_questions.updateMany({
          where: {
            id: bound.order[i].question_id,
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            quiz_id: quiz.id,
          },
          data: { position: i + 1 },
        });
      }
      await writeQuizAudit(tx, scope, 'quiz.reordered', 'lms_quiz', quiz.id);
      if (quiz.status !== 'PUBLISHED') return { status: quiz.status, version: null };
      // Published: the new order becomes the next immutable version; attempts on
      // earlier versions keep their own snapshot untouched.
      const version = await createQuizVersion(tx, scope, quiz.id, () => bound.order, dto.intent_id, true);
      return { status: quiz.status, version: versionView(version) };
    });
  }
}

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
