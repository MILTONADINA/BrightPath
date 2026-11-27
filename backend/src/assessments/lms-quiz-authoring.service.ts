import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_QUIZ_AUTHORITY_VERSIONS,
  LMS_QUIZ_CAPABILITY_GRANTS,
  type LmsQuizAuthorityVersionPort,
  type LmsQuizCapabilityGrantPort,
} from './lms-quiz-model-ports';
import {
  loadScopedQuiz,
  quizView,
  writeQuizAudit,
} from './lms-quiz-model.helper';
import {
  authorizeAuthorForQuiz,
  type QuizAuthorDeps,
} from './lms-quiz-authority.helper';
import type {
  LmsQuizCreateDto,
  LmsQuizPolicyBindDto,
  LmsQuizUpdateDto,
} from './dto/lms-quiz-model.dto';
import {
  createQuizDraft,
  bindQuizPolicy,
} from './lms-quiz-authoring-write.helper';

/**
 * BPB-LMS-QUIZ-MODEL authoring: create a draft on one anchor (FR-001), edit a
 * draft with compare-and-set, and bind an immutable policy version (FR-002).
 * No attempt is ever allocated on these paths.
 */
@Injectable()
export class LmsQuizAuthoringService {
  private readonly deps: QuizAuthorDeps;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_QUIZ_CAPABILITY_GRANTS) grants: LmsQuizCapabilityGrantPort,
    @Inject(LMS_QUIZ_AUTHORITY_VERSIONS) versions: LmsQuizAuthorityVersionPort,
  ) {
    this.deps = { prisma, grants, versions };
  }

  async create(userId: string, dto: LmsQuizCreateDto) {
    return createQuizDraft(this.prisma, this.deps, userId, dto);
  }

  async update(userId: string, quizId: string, dto: LmsQuizUpdateDto) {
    const { scope, quiz } = await authorizeAuthorForQuiz(
      this.deps,
      userId,
      quizId,
    );
    if (quiz.status !== 'DRAFT')
      throw new DomainException(
        ErrorCode.QUIZ_NOT_DRAFT,
        'Quiz is not a draft',
      );
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.lms_quizzes.updateMany({
        where: {
          id: quiz.id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          status: 'DRAFT',
          row_version: dto.expected_row_version,
        },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.assessment_category_version !== undefined
            ? { assessment_category_version: dto.assessment_category_version }
            : {}),
          row_version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      if (result.count !== 1) {
        throw new DomainException(
          ErrorCode.QUIZ_INTENT_CONFLICT,
          'Quiz changed since it was read',
        );
      }
      await writeQuizAudit(tx, scope, 'quiz.edited', 'lms_quiz', quiz.id);
      return quizView(await loadScopedQuiz(tx, scope, quiz.id));
    });
  }

  async bindPolicy(userId: string, quizId: string, dto: LmsQuizPolicyBindDto) {
    return bindQuizPolicy(this.prisma, this.deps, userId, quizId, dto);
  }
}
