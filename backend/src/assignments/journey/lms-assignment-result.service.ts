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
  journeyPageSize,
  resolveJourneyAssignment,
  resolveJourneyLearner,
} from '../lms-assignment-journey.helper';
import {
  LEARNER_VISIBLE_RESULT_STATES,
  boundedScore,
  resolveScopedAttempt,
  resultStateFor,
  resultView,
  writeResult,
} from './lms-assignment-result.helper';
import {
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyRecordResultDto,
} from '../dto/lms-assignment-journey.dto';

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
    await assertJourneyStaffAuthority(this.prisma, scope, actorId, LMS_JOURNEY_CAPABILITY.GRADE);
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

    const version = await this.prisma.assignment_versions.findFirst({
      where: { id: scoped.attempt.version_id, tenant_id: tenantId, organization_id: scope.organizationId },
      select: { max_score: true },
    });
    if (!version) throw journeyNotFound();
    const score = boundedScore(dto.score, version.max_score);
    const now = new Date();
    const state = resultStateFor(dto.action, scope, now);
    const latest = await this.prisma.assignment_results.findFirst({
      where: { tenant_id: tenantId, organization_id: scope.organizationId, attempt_id: attemptId },
      orderBy: { result_version: 'desc' },
      select: { id: true, result_version: true },
    });
    if ((latest?.result_version ?? 0) !== dto.baseResultVersion) throw this.staleBase();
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
      return { replayed: false, body: { resultId: row.id, resultVersion: row.result_version, state: row.state } };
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
      select: { id: true, result_version: true, state: true, effect_digest: true },
    });
    if (!prior) return null;
    assertSameIntent(prior.effect_digest, digest);
    return {
      replayed: true,
      body: { resultId: prior.id, resultVersion: prior.result_version, state: prior.state },
    };
  }

  /** Grader lineage: every version, newest first; earlier versions stay retrievable. */
  async history(
    tenantId: string,
    actorId: string,
    attemptId: string,
    query: LmsAssignmentJourneyPageQueryDto,
  ) {
    const { scope } = await resolveScopedAttempt(this.prisma, tenantId, attemptId);
    await assertJourneyStaffAuthority(this.prisma, scope, actorId, LMS_JOURNEY_CAPABILITY.GRADE);
    const take = journeyPageSize(query.limit);
    const rows = await this.prisma.assignment_results.findMany({
      where: { tenant_id: tenantId, organization_id: scope.organizationId, attempt_id: attemptId },
      orderBy: { result_version: 'desc' },
      take,
    });
    return { data: rows.map(resultView), nextCursor: null };
  }

  /** Learner projection: released versions only, delivery and read state as separate fields. */
  async learnerResults(tenantId: string, userId: string, assignmentId: string) {
    const scope = await resolveJourneyAssignment(this.prisma, tenantId, assignmentId);
    const { studentId } = await resolveJourneyLearner(this.prisma, scope, userId);
    const where = { tenant_id: tenantId, organization_id: scope.organizationId };
    const attempts = await this.prisma.assignment_attempts.findMany({
      where: { ...where, assignment_id: assignmentId, student_id: studentId },
      select: { id: true },
      take: 100,
    });
    const rows = attempts.length
      ? await this.prisma.assignment_results.findMany({
          where: {
            ...where,
            attempt_id: { in: attempts.map((a) => a.id) },
            state: { in: [...LEARNER_VISIBLE_RESULT_STATES] },
          },
          orderBy: [{ attempt_id: 'asc' }, { result_version: 'desc' }],
          take: 100,
        })
      : [];
    const reads = rows.length
      ? await this.prisma.assignment_result_reads.findMany({
          where: { ...where, student_id: studentId, result_id: { in: rows.map((r) => r.id) } },
          select: { result_id: true, read_at: true },
          take: rows.length,
        })
      : [];
    const readAt = new Map(reads.map((r) => [r.result_id, r.read_at.toISOString()]));
    return {
      data: rows.map((row) => ({ ...resultView(row), readAt: readAt.get(row.id) ?? null })),
    };
  }

  /** FR-010: a human read is its own event; it never touches delivery state. */
  async markRead(tenantId: string, userId: string, resultId: string): Promise<void> {
    const result = await this.prisma.assignment_results.findFirst({
      where: { id: resultId, tenant_id: tenantId, state: { in: [...LEARNER_VISIBLE_RESULT_STATES] } },
      select: { id: true, attempt_id: true, organization_id: true },
    });
    if (!result) throw journeyNotFound();
    const { scope, attempt } = await resolveScopedAttempt(this.prisma, tenantId, result.attempt_id);
    if (scope.organizationId !== result.organization_id) throw journeyNotFound();
    const { studentId } = await resolveJourneyLearner(this.prisma, scope, userId);
    if (attempt.student_id !== studentId) throw journeyNotFound();
    await this.prisma.assignment_result_reads.createMany({
      data: [{ tenant_id: tenantId, organization_id: scope.organizationId, result_id: result.id, student_id: studentId }],
      skipDuplicates: true,
    });
  }
}
