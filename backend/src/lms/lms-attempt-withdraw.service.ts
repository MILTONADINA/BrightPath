import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsAssignmentModelWithdrawDto } from './dto/lms-assignment-model.dto';
import { loadLearner, loadLearnerContext } from './lms-attempt-context.helper';
import { lmsRequestDigest } from './lms-policy-write.helper';
import { raceToNull } from './lms-assignment-model-access.helper';
import { appendVersion, moveAttempt } from './lms-attempt-write.helper';
import { replayAttemptIntent } from './lms-attempt-replay.helper';
import { loadSubmitView, type LmsSubmitView } from './lms-attempt-view.helper';

/**
 * US-65.4 / FR-007: withdraw a submitted attempt. A versioned transition with a reason and
 * an audit fact in one transaction; the submitted bytes and receipt stay retrievable and a
 * published result is never edited here.
 */
@Injectable()
export class LmsAttemptWithdrawService {
  constructor(private readonly prisma: PrismaService) {}

  async withdraw(
    userId: string,
    assignmentId: string,
    attemptId: string,
    dto: LmsAssignmentModelWithdrawDto,
    idempotencyKey: string,
  ): Promise<LmsSubmitView> {
    const { tenantId, student } = await loadLearner(this.prisma, userId);
    const attempt = await this.prisma.lms_assignment_attempts.findFirst({
      where: {
        id: attemptId,
        tenant_id: tenantId,
        assignment_id: assignmentId,
        student_id: student.id,
      },
    });
    if (!attempt) throw new NotFoundException('Attempt not found');
    const digest = lmsRequestDigest('withdraw', assignmentId, {
      attempt_id: attemptId,
      reason: dto.reason.trim(),
    });
    const replay = await replayAttemptIntent(this.prisma, {
      tenantId,
      studentId: student.id,
      assignmentId,
      intentId: dto.intent_id,
      digest,
    });
    if (replay) return replay;
    if (attempt.state !== 'submitted') {
      throw new DomainException(
        ErrorCode.SUBMISSION_ATTEMPT_STATE_INVALID,
        'Only a submitted attempt can be withdrawn.',
        { state: attempt.state },
      );
    }
    const ctx = await loadLearnerContext(this.prisma, userId, assignmentId);
    const input = {
      ctx,
      userId,
      intentId: dto.intent_id,
      idempotencyKey,
      digest,
      draft: null,
      attempts: [attempt],
      payload: null,
    };
    const versionNo = attempt.current_version_no + 1;
    const versionId = await raceToNull(() =>
      this.prisma.$transaction(async (tx) => {
        const version = await appendVersion(
          tx,
          input,
          attempt.id,
          versionNo,
          'withdrawn',
          {
            reason: dto.reason.trim(),
          },
        );
        await moveAttempt(tx, attempt, 'submitted', 'withdrawn', versionNo);
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            school_id: ctx.assignment.organization_id ?? null,
            action: 'LMS_ATTEMPT_WITHDRAWN',
            resource_type: 'LmsAssignmentAttempt',
            resource_id: attempt.id,
            changes: { version_no: versionNo },
            status: 'success',
          },
        });
        return version.id;
      }),
    );
    if (versionId === null) {
      const raced = await replayAttemptIntent(this.prisma, {
        tenantId,
        studentId: student.id,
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
    return loadSubmitView(this.prisma, tenantId, assignmentId, versionId);
  }
}
