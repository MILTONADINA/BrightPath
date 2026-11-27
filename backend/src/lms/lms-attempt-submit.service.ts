import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertFilePurposesEnabled,
  LMS_ASSIGNMENT_FILE_PROFILE,
  LMS_FILE_PROFILE_DISABLED,
  type LmsAssignmentFileProfile,
} from './lms-assignment-file-profile';
import { assertLmsFilePayloadAttachable } from './lms-assignment-file-reservation.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsAssignmentModelSubmitDto } from './dto/lms-assignment-model.dto';
import { loadLearnerContext } from './lms-attempt-context.helper';
import { lmsRequestDigest } from './lms-policy-write.helper';
import {
  emitLmsSignal,
  raceToNull,
} from './lms-assignment-model-access.helper';
import {
  parseClientCapturedAt,
  validateLmsSubmissionPayload,
} from './lms-submission-payload.helper';
import { writeSubmission } from './lms-attempt-write.helper';
import { replayAttemptIntent } from './lms-attempt-replay.helper';
import { loadSubmitView, type LmsSubmitView } from './lms-attempt-view.helper';
import {
  commitOrIndeterminate,
  indeterminateSubmitView,
  LMS_COMMIT_INDETERMINATE,
  type LmsIndeterminateSubmitView,
} from './lms-attempt-commit.helper';

/**
 * US-65.4 / FR-004 / FR-006: submit one attempt. The learner, tenant and school come from
 * the principal; the payload is validated against the bound policy before anything is
 * written; the receipt instant is the server clock; a retry with the same intent returns
 * the original receipt and creates nothing.
 */
@Injectable()
export class LmsAttemptSubmitService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(LMS_ASSIGNMENT_FILE_PROFILE)
    private readonly fileProfile: LmsAssignmentFileProfile = LMS_FILE_PROFILE_DISABLED,
  ) {}

  async submit(
    userId: string,
    assignmentId: string,
    dto: LmsAssignmentModelSubmitDto,
    idempotencyKey: string,
  ): Promise<LmsSubmitView | LmsIndeterminateSubmitView> {
    const ctx = await loadLearnerContext(this.prisma, userId, assignmentId);
    // A file-format policy is dormant while the profile lists no file purpose.
    if (ctx.policy.submission_format === 'file_upload') {
      assertFilePurposesEnabled(this.fileProfile);
    }
    const digest = lmsRequestDigest('submit', assignmentId, {
      text: dto.text,
      link: dto.link,
      file_id: dto.file_id,
      attempt_id: dto.attempt_id,
      client_captured_at: dto.client_captured_at,
    });
    const replay = await replayAttemptIntent(this.prisma, {
      tenantId: ctx.tenantId,
      studentId: ctx.student.id,
      assignmentId,
      intentId: dto.intent_id,
      digest,
    });
    if (replay) return replay;

    let payload;
    let clientCapturedAt;
    try {
      payload = validateLmsSubmissionPayload(dto, ctx.policy);
      clientCapturedAt = parseClientCapturedAt(dto.client_captured_at);
    } catch (error) {
      emitLmsSignal('submission_payload_invalid', {
        tenant_id: ctx.tenantId,
        assignment_id: assignmentId,
      });
      throw error;
    }
    assertLmsFilePayloadAttachable(payload);
    const attempts = await this.prisma.lms_assignment_attempts.findMany({
      where: {
        tenant_id: ctx.tenantId,
        assignment_id: assignmentId,
        student_id: ctx.student.id,
      },
      orderBy: { attempt_no: 'asc' },
      take: 50,
    });
    const draft = this.pickDraft(attempts, dto.attempt_id);
    if (!draft && attempts.length >= ctx.policy.attempts_allowed) {
      throw new DomainException(
        ErrorCode.SUBMISSION_ATTEMPTS_EXHAUSTED,
        'You have used every attempt allowed for this assignment.',
        { attempts_allowed: ctx.policy.attempts_allowed },
      );
    }
    const versionId = await raceToNull(() =>
      commitOrIndeterminate(this.prisma, (tx) =>
        writeSubmission(
          tx,
          {
            ctx,
            userId,
            intentId: dto.intent_id,
            idempotencyKey,
            digest,
            draft,
            attempts,
            payload,
          },
          new Date(),
          clientCapturedAt,
        ),
      ),
    );
    // AC-010: the commit answer was lost after the body finished; the retry reconciles.
    if (versionId === LMS_COMMIT_INDETERMINATE) {
      return indeterminateSubmitView(dto.intent_id);
    }
    if (versionId === null) {
      const raced = await replayAttemptIntent(this.prisma, {
        tenantId: ctx.tenantId,
        studentId: ctx.student.id,
        assignmentId,
        intentId: dto.intent_id,
        digest,
      });
      if (raced) return raced;
      throw new DomainException(
        ErrorCode.SUBMISSION_ATTEMPTS_EXHAUSTED,
        'Another submission for this assignment was accepted first.',
        { attempts_allowed: ctx.policy.attempts_allowed },
      );
    }
    return loadSubmitView(this.prisma, ctx.tenantId, assignmentId, versionId);
  }

  private pickDraft<T extends { id: string; state: string }>(
    attempts: readonly T[],
    attemptId: string | undefined,
  ): T | null {
    if (attemptId) {
      const named = attempts.find((a) => a.id === attemptId);
      if (!named) throw new NotFoundException('Attempt not found');
      if (named.state !== 'draft') {
        throw new DomainException(
          ErrorCode.SUBMISSION_ATTEMPT_STATE_INVALID,
          'Only a draft attempt can be submitted.',
        );
      }
      return named;
    }
    return attempts.find((a) => a.state === 'draft') ?? null;
  }
}
