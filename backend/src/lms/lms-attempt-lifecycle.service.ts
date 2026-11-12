import { Inject, Injectable, Optional } from '@nestjs/common';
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
import { LmsAssignmentModelAttemptDto } from './dto/lms-assignment-model.dto';
import { loadLearnerContext } from './lms-attempt-context.helper';
import { lmsRequestDigest } from './lms-policy-write.helper';
import {
  emitLmsSignal,
  raceToNull,
} from './lms-assignment-model-access.helper';
import { validateLmsDraftPayload } from './lms-submission-payload.helper';
import {
  appendVersion,
  moveAttempt,
  openAttempt,
} from './lms-attempt-write.helper';
import { replayAttemptIntent } from './lms-attempt-replay.helper';
import { loadSubmitView, type LmsSubmitView } from './lms-attempt-view.helper';

/**
 * US-65.4: create or continue a draft attempt (the server allocates the identity) and
 * withdraw a submitted attempt (a versioned transition with a reason). Every step appends
 * an immutable version; nothing is overwritten.
 */
@Injectable()
export class LmsAttemptLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(LMS_ASSIGNMENT_FILE_PROFILE)
    private readonly fileProfile: LmsAssignmentFileProfile = LMS_FILE_PROFILE_DISABLED,
  ) {}

  async createDraft(
    userId: string,
    assignmentId: string,
    dto: LmsAssignmentModelAttemptDto,
    idempotencyKey: string,
  ): Promise<LmsSubmitView> {
    const ctx = await loadLearnerContext(this.prisma, userId, assignmentId);
    // A file-format policy is dormant while the profile lists no file purpose.
    if (ctx.policy.submission_format === 'file_upload') {
      assertFilePurposesEnabled(this.fileProfile);
    }
    const digest = lmsRequestDigest('attempt', assignmentId, {
      text: dto.text,
      link: dto.link,
      file_id: dto.file_id,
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
    try {
      payload = validateLmsDraftPayload(dto, ctx.policy);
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
    const draft = attempts.find((a) => a.state === 'draft') ?? null;
    if (!draft && attempts.length >= ctx.policy.attempts_allowed) {
      throw new DomainException(
        ErrorCode.SUBMISSION_ATTEMPTS_EXHAUSTED,
        'You have used every attempt allowed for this assignment.',
        { attempts_allowed: ctx.policy.attempts_allowed },
      );
    }
    const input = {
      ctx,
      userId,
      intentId: dto.intent_id,
      idempotencyKey,
      digest,
      draft,
      attempts,
      payload,
    };
    const versionId = await raceToNull(() =>
      this.prisma.$transaction(async (tx) => {
        const attempt = draft ?? (await openAttempt(tx, input, 'draft'));
        const versionNo = draft ? draft.current_version_no + 1 : 1;
        const version = await appendVersion(
          tx,
          input,
          attempt.id,
          versionNo,
          'draft',
          { payload },
        );
        if (draft) await moveAttempt(tx, draft, 'draft', 'draft', versionNo);
        return version.id;
      }),
    );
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
        ErrorCode.SUBMISSION_ATTEMPT_STATE_INVALID,
        'This attempt changed while you were working. Reload and try again.',
      );
    }
    return loadSubmitView(this.prisma, ctx.tenantId, assignmentId, versionId);
  }
}
