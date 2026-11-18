import { Inject, Injectable } from '@nestjs/common';
import { Prisma, type lms_quizzes } from '@prisma/client';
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
  intentReused,
  isUniqueViolation,
  loadScopedQuiz,
  quizView,
  resolveQuizAnchor,
  resolveQuizTenant,
  writeQuizAudit,
} from './lms-quiz-model.helper';
import { authorizeAuthorForAnchor, authorizeAuthorForQuiz, type QuizAuthorDeps } from './lms-quiz-authority.helper';
import { policyCreateData, policyView } from './lms-quiz-policy.helper';
import { decimalPlaces } from './lms-quiz-exact-decimal.helper';
import type { LmsQuizCreateDto, LmsQuizPolicyBindDto, LmsQuizUpdateDto } from './dto/lms-quiz-model.dto';
import { assertAccommodationPartition } from '../lms/lms-accommodation-partition.helper';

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
    const tenantId = await resolveQuizTenant(this.prisma, userId);
    const anchor = await resolveQuizAnchor(this.prisma, tenantId, dto);
    if (!anchor.ok) {
      throw new DomainException(ErrorCode.QUIZ_ANCHOR_INVALID, 'Quiz anchor is invalid', {
        reason: anchor.reason,
      });
    }
    const ref = { classId: dto.class_id as string, subjectId: dto.subject_id as string };
    const { scope, creatorAssignmentVersion } = await authorizeAuthorForAnchor(
      this.deps,
      userId,
      tenantId,
      anchor.organizationId,
      ref,
    );
    const replay = await this.prisma.lms_quizzes.findFirst({
      where: { tenant_id: tenantId, organization_id: scope.organizationId, intent_id: dto.intent_id },
    });
    if (replay) return this.replayCreate(replay, userId, dto);
    const created = await this.prisma
      .$transaction(async (tx) => {
        const quiz = await tx.lms_quizzes.create({
          data: {
            tenant_id: tenantId,
            organization_id: scope.organizationId,
            class_id: ref.classId,
            subject_id: ref.subjectId,
            offering_id: null,
            title: dto.title,
            assessment_category_version: dto.assessment_category_version,
            creator_principal_id: userId,
            creator_assignment_version: creatorAssignmentVersion,
            intent_id: dto.intent_id,
          },
        });
        await writeQuizAudit(tx, scope, 'quiz.created', 'lms_quiz', quiz.id);
        return quiz;
      })
      .catch(async (error: unknown) => {
        if (!isUniqueViolation(error)) throw error;
        const winner = await this.prisma.lms_quizzes.findFirst({
          where: { tenant_id: tenantId, organization_id: scope.organizationId, intent_id: dto.intent_id },
        });
        if (!winner) throw error;
        return winner;
      });
    return this.replayCreate(created, userId, dto);
  }

  private replayCreate(
    existing: lms_quizzes,
    userId: string,
    dto: LmsQuizCreateDto,
  ) {
    const same =
      existing.creator_principal_id === userId &&
      existing.class_id === (dto.class_id ?? null) &&
      existing.subject_id === (dto.subject_id ?? null) &&
      existing.title === dto.title &&
      existing.assessment_category_version === dto.assessment_category_version;
    if (!same) intentReused();
    return quizView(existing);
  }

  async update(userId: string, quizId: string, dto: LmsQuizUpdateDto) {
    const { scope, quiz } = await authorizeAuthorForQuiz(this.deps, userId, quizId);
    if (quiz.status !== 'DRAFT') throw new DomainException(ErrorCode.QUIZ_NOT_DRAFT, 'Quiz is not a draft');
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
        throw new DomainException(ErrorCode.QUIZ_INTENT_CONFLICT, 'Quiz changed since it was read');
      }
      await writeQuizAudit(tx, scope, 'quiz.edited', 'lms_quiz', quiz.id);
      return quizView(await loadScopedQuiz(tx, scope, quiz.id));
    });
  }

  async bindPolicy(userId: string, quizId: string, dto: LmsQuizPolicyBindDto) {
    const { scope, quiz } = await authorizeAuthorForQuiz(this.deps, userId, quizId);
    const opens = new Date(dto.opens_at);
    const closes = new Date(dto.closes_at);
    if (!(closes.getTime() > opens.getTime())) {
      throw new DomainException(ErrorCode.QUIZ_PUBLICATION_REFUSED, 'Availability interval is ambiguous', {
        missing: ['AVAILABILITY_INTERVAL'],
      });
    }
    const places = decimalPlaces(dto.max_score);
    if (places === null || places > dto.score_precision) {
      throw new DomainException(ErrorCode.QUIZ_PUBLICATION_REFUSED, 'Score exceeds its bound precision', {
        missing: ['SCORE_PRECISION'],
      });
    }
    const replay = await this.prisma.lms_quiz_policy_versions.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.quiz_id !== quiz.id) intentReused();
      return policyView(replay);
    }
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const latest = await tx.lms_quiz_policy_versions.findFirst({
          where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, quiz_id: quiz.id },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        await assertAccommodationPartition(tx, scope.tenantId, scope.organizationId, dto.accommodation_policy_ref);
        const row = await tx.lms_quiz_policy_versions.create({
          data: policyCreateData(scope, quiz.id, (latest?.version_no ?? 0) + 1, dto, opens, closes),
        });
        await writeQuizAudit(tx, scope, 'quiz.policy_bound', 'lms_quiz_policy_version', row.id);
        return row;
      });
      return policyView(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DomainException(ErrorCode.QUIZ_INTENT_CONFLICT, 'Concurrent policy binding');
      }
      throw error;
    }
  }
}
