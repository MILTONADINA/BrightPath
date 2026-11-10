import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import {
  type JourneyAssignmentScope,
  assertSameIntent,
  isIndeterminateFailure,
  isUniqueViolation,
  journeyDigest,
  journeyIdempotencyKey,
  resolveJourneyAssignment,
  resolveJourneyLearner,
} from '../lms-assignment-journey.helper';
import { resolveLearnerPublishedVersion } from './lms-assignment-learner-read.helper';
import { classifyLateness } from './lms-assignment-lateness.policy';
import {
  type AttemptBody,
  attemptBody,
  latestExtension,
  latestLatenessClassification,
  tenantTimeZone,
  writeAttempt,
} from './lms-assignment-attempt.helper';
import { listLearnerAttempts } from './lms-assignment-attempt-list.helper';
import {
  LMS_JOURNEY_FILE_STATE_PORT,
  type LmsJourneyFileStatePort,
  assertAllFilesUsable,
} from './lms-assignment-file-state.port';
import {
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneySubmitAttemptDto,
} from '../dto/lms-assignment-journey.dto';

type AttemptOutcomeBody = { replayed: boolean; body: AttemptBody };

/**
 * US-64.2 / FR-004..FR-006 / FR-011: learner reads the exact published version and submits a
 * numbered, version-bound attempt that is safe to retry with the same intent.
 *
 * Maximum attempts and redo are school facts not yet supplied (LB-07-SCHOOL-FACTS, open
 * question 3), so a second distinct attempt is refused as CONFLICTED rather than defaulted.
 */
@Injectable()
export class LmsAssignmentAttemptService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_JOURNEY_FILE_STATE_PORT) private readonly files: LmsJourneyFileStatePort,
  ) {}

  async publishedVersion(tenantId: string, userId: string, assignmentId: string) {
    const scope = await resolveJourneyAssignment(this.prisma, tenantId, assignmentId);
    const { studentId } = await resolveJourneyLearner(this.prisma, scope, userId);
    return resolveLearnerPublishedVersion(this.prisma, scope, studentId);
  }

  async submit(
    tenantId: string,
    userId: string,
    assignmentId: string,
    dto: LmsAssignmentJourneySubmitAttemptDto,
    idempotencyHeader?: string,
  ): Promise<AttemptOutcomeBody> {
    const scope = await resolveJourneyAssignment(this.prisma, tenantId, assignmentId);
    const { studentId } = await resolveJourneyLearner(this.prisma, scope, userId);
    const fileIds = [...(dto.fileIds ?? [])].sort();
    const text = dto.text?.trim() ? dto.text : null;
    const linkUrl = dto.linkUrl ?? null;
    const transferStartedAt = dto.transferStartedAt ? new Date(dto.transferStartedAt) : null;
    const digest = journeyDigest({
      op: LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT,
      tenantId,
      organizationId: scope.organizationId,
      assignmentId,
      studentId,
      text,
      linkUrl,
      fileIds,
      transferStartedAt,
    });
    const replay = await this.replay(scope, dto.intent_id, digest);
    if (replay) return replay;

    if (!text && !linkUrl && !fileIds.length) {
      throw new DomainException(
        ErrorCode.LMS_ASSIGNMENT_ATTEMPT_REJECTED,
        'An attempt needs text, a link or a file.',
        { state: 'REJECTED' },
      );
    }
    const published = await resolveLearnerPublishedVersion(this.prisma, scope, studentId);
    const committed = await this.prisma.assignment_attempts.count({
      where: {
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        assignment_id: assignmentId,
        student_id: studentId,
        state: 'COMMITTED',
      },
    });
    if (committed > 0) throw this.conflicted();
    if (fileIds.length) {
      const states = await this.files.statesFor({
        tenantId,
        organizationId: scope.organizationId,
        ownerPrincipalId: userId,
        fileIds,
      });
      assertAllFilesUsable(fileIds, states);
    }
    const extension = await latestExtension(this.prisma, scope, studentId);
    const receiptAt = new Date();
    const lateness = classifyLateness({
      receiptAt,
      dueAt: published.dueAt ? new Date(published.dueAt) : null,
      extensionDueAt: extension?.due_at ?? null,
      transferStartedAt,
    });
    const timeZone = await tenantTimeZone(this.prisma, tenantId);
    try {
      const row = await this.prisma.$transaction((tx) =>
        writeAttempt(tx, {
          scope,
          studentId,
          versionId: published.versionId,
          attemptNo: committed + 1,
          intentId: dto.intent_id,
          idempotencyKey: journeyIdempotencyKey(idempotencyHeader, dto.intent_id),
          effectDigest: digest,
          text,
          linkUrl,
          fileIds,
          receiptAt,
          timeZone,
          extensionVersion: extension?.version_no ?? null,
          lateness,
        }),
      );
      return { replayed: false, body: attemptBody(row, lateness.classification) };
    } catch (error) {
      const raced = await this.replay(scope, dto.intent_id, digest).catch(() => null);
      if (raced) return raced;
      if (isUniqueViolation(error)) throw this.conflicted();
      // FR-006: a lost commit answer is INDETERMINATE; the same intent resolves it on retry.
      if (isIndeterminateFailure(error)) {
        return { replayed: false, body: attemptBody(null, null, 'INDETERMINATE') };
      }
      throw error;
    }
  }

  async listMine(
    tenantId: string,
    userId: string,
    assignmentId: string,
    query: LmsAssignmentJourneyPageQueryDto,
  ) {
    const scope = await resolveJourneyAssignment(this.prisma, tenantId, assignmentId);
    const { studentId } = await resolveJourneyLearner(this.prisma, scope, userId);
    return listLearnerAttempts(this.prisma, this.files, {
      scope,
      studentId,
      principalId: userId,
      limit: query.limit,
      cursor: query.cursor,
    });
  }

  private conflicted(): DomainException {
    return new DomainException(
      ErrorCode.LMS_ASSIGNMENT_ATTEMPT_CONFLICTED,
      'An attempt was already submitted for this assignment.',
      { state: 'CONFLICTED' },
    );
  }

  private async replay(
    scope: JourneyAssignmentScope,
    intentId: string,
    digest: string,
  ): Promise<AttemptOutcomeBody | null> {
    const prior = await this.prisma.assignment_attempts.findFirst({
      where: { tenant_id: scope.tenantId, intent_id: intentId },
      select: { id: true, attempt_no: true, state: true, receipt_at: true, effect_digest: true },
    });
    if (!prior) return null;
    assertSameIntent(prior.effect_digest, digest);
    const lateness = await latestLatenessClassification(this.prisma, scope, prior.id);
    return { replayed: true, body: attemptBody(prior, lateness) };
  }
}
