import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import {
  assertJourneyStaffAuthority,
  assertSameIntent,
  isUniqueViolation,
  journeyDigest,
  journeyNotFound,
} from '../lms-assignment-journey.helper';
import {
  boundedScore,
  resolveScopedAttempt,
  resultStateFor,
  writeResult,
} from './lms-assignment-result.helper';
import { attemptMaxScore } from './lms-assignment-attempt.helper';
import {
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyRecordResultDto,
} from '../dto/lms-assignment-journey.dto';
import {
  listLearnerResults,
  markResultRead,
  listResultHistory,
} from './lms-assignment-result-learner.helper';

/** US-64.3 / FR-008..FR-010: versioned results, separate delivery and read state. */
@Injectable()
export class LmsAssignmentResultService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    tenantId: string,
    actorId: string,
    attemptId: string,
    dto: LmsAssignmentJourneyRecordResultDto,
  ) {
    const scoped = await resolveScopedAttempt(this.prisma, tenantId, attemptId);
    const { scope } = scoped;
    await assertJourneyStaffAuthority(
      this.prisma,
      scope,
      actorId,
      LMS_JOURNEY_CAPABILITY.GRADE,
    );
    const digest = journeyDigest({
      op: LMS_JOURNEY_OPERATION.RECORD_RESULT,
      tenantId,
      organizationId: scope.organizationId,
      attemptId,
      actorId,
      score: dto.score,
      feedback: dto.feedback ?? null,
      action: dto.action,
      base: dto.baseResultVersion,
    });
    const replay = await this.replay(tenantId, dto.intent_id, digest);
    if (replay) return replay;

    const { maxScore } = await attemptMaxScore(
      this.prisma,
      scope,
      scoped.attempt.policy_version,
    );
    if (!maxScore) throw journeyNotFound();
    const score = boundedScore(dto.score, maxScore);
    const now = new Date();
    const state = resultStateFor(dto.action, scope, now);
    const latest = await this.prisma.assignment_results.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        attempt_id: attemptId,
      },
      orderBy: { result_version: 'desc' },
      select: { id: true, result_version: true },
    });
    if ((latest?.result_version ?? 0) !== dto.baseResultVersion)
      throw this.staleBase();
    try {
      const row = await this.prisma.$transaction((tx) =>
        writeResult(tx, {
          scoped,
          actorId,
          intentId: dto.intent_id,
          effectDigest: digest,
          resultVersion: dto.baseResultVersion + 1,
          supersedesId: latest?.id ?? null,
          score,
          feedback: dto.feedback ?? null,
          state,
          now,
        }),
      );
      return {
        replayed: false,
        body: {
          resultId: row.id,
          resultVersion: row.result_version,
          state: row.state,
        },
      };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.replay(tenantId, dto.intent_id, digest);
      if (raced) return raced;
      throw this.staleBase();
    }
  }

  private staleBase(): DomainException {
    return new DomainException(
      ErrorCode.LMS_ASSIGNMENT_STALE_BASE_RESULT,
      'A newer result version exists; reload before saving.',
    );
  }

  private async replay(tenantId: string, intentId: string, digest: string) {
    const prior = await this.prisma.assignment_results.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      select: {
        id: true,
        result_version: true,
        state: true,
        effect_digest: true,
      },
    });
    if (!prior) return null;
    assertSameIntent(prior.effect_digest, digest);
    return {
      replayed: true,
      body: {
        resultId: prior.id,
        resultVersion: prior.result_version,
        state: prior.state,
      },
    };
  }

  /** Grader lineage: every version, newest first; earlier versions stay retrievable. */
  async history(
    tenantId: string,
    actorId: string,
    attemptId: string,
    query: LmsAssignmentJourneyPageQueryDto,
  ) {
    return listResultHistory(this.prisma, tenantId, actorId, attemptId, query);
  }

  /** Learner projection: released versions only, delivery and read state as separate fields. */
  async learnerResults(tenantId: string, userId: string, assignmentId: string) {
    return listLearnerResults(this.prisma, tenantId, userId, assignmentId);
  }

  /** FR-010: a human read is its own event; it never touches delivery state. */
  async markRead(
    tenantId: string,
    userId: string,
    resultId: string,
  ): Promise<void> {
    return markResultRead(this.prisma, tenantId, userId, resultId);
  }
}
