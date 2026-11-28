import { Inject, Injectable, Logger } from '@nestjs/common';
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
import { intentReused, writeQuizAudit } from './lms-quiz-model.helper';
import {
  authorizeAuthorForQuiz,
  type QuizAuthorDeps,
} from './lms-quiz-authority.helper';
import {
  createQuizVersion,
  loadQuizQuestions,
  versionView,
} from './lms-quiz-version.helper';
import type {
  LmsQuizQuestionCreateDto,
  LmsQuizReorderDto,
} from './dto/lms-quiz-model.dto';
import { addQuizQuestion } from './lms-quiz-questions-add.helper';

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

  async addQuestion(
    userId: string,
    quizId: string,
    dto: LmsQuizQuestionCreateDto,
  ) {
    return addQuizQuestion(
      this.prisma,
      this.deps,
      this.logger,
      userId,
      quizId,
      dto,
    );
  }

  async reorder(userId: string, quizId: string, dto: LmsQuizReorderDto) {
    const { scope, quiz } = await authorizeAuthorForQuiz(
      this.deps,
      userId,
      quizId,
    );
    const replay = await this.prisma.lms_quiz_versions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: dto.intent_id,
      },
    });
    if (replay) {
      if (replay.quiz_id !== quiz.id) intentReused();
      return { status: quiz.status, version: versionView(replay) };
    }
    return this.prisma.$transaction(async (tx) => {
      const current = await loadQuizQuestions(tx, scope, quiz.id);
      const bound = bindQuestionOrder(dto.question_ids, current);
      if (!bound.ok) {
        throw new DomainException(
          ErrorCode.QUESTION_SCHEMA_INVALID,
          'Invalid question order',
          {
            path: 'question_ids',
            reason: bound.reason,
          },
        );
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
      if (quiz.status !== 'PUBLISHED')
        return { status: quiz.status, version: null };
      // Published: the new order becomes the next immutable version; attempts on
      // earlier versions keep their own snapshot untouched.
      const version = await createQuizVersion(
        tx,
        scope,
        quiz.id,
        () => bound.order,
        dto.intent_id,
        true,
      );
      return { status: quiz.status, version: versionView(version) };
    });
  }
}

export { questionAuthorView } from './lms-quiz-questions-add.helper';
