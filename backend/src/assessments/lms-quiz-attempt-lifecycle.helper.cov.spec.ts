import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  abandonAttemptTx,
  deadlineFinalStatus,
  finalizeAtDeadline,
  invalidateAttemptTx,
  markAttemptConflictedTx,
} from './lms-quiz-attempt-lifecycle.helper';

const learner = {
  tenantId: 'tenant-1',
  organizationId: 'org-1',
  studentId: 'stu-1',
  userId: 'user-1',
};
const now = new Date('2026-05-02T00:00:00.000Z');
const attempt = {
  id: 'att-1',
  status: 'IN_PROGRESS',
  deadline_at: new Date('2026-05-01T00:00:00.000Z'),
  quiz_version_id: 'ver-1',
  student_id: 'stu-1',
} as never;

describe('quiz attempt deadline and disabled transitions', () => {
  it('chooses no final status and leaves the attempt when the policy is silent', async () => {
    expect(deadlineFinalStatus({ attempt_policy_ref: 'ref-1' })).toBeNull();
    const prisma = {
      lms_quiz_versions: { findFirst: jest.fn().mockResolvedValue(null) },
      lms_quiz_policy_versions: { findFirst: jest.fn() },
    };
    await expect(
      finalizeAtDeadline(prisma as never, learner, attempt, now),
    ).resolves.toBe(attempt);
    expect(prisma.lms_quiz_policy_versions.findFirst).not.toHaveBeenCalled();
  });

  it('returns the stored attempt when a concurrent reader already finalized', async () => {
    const stored = { ...attempt, status: 'EXPIRED' };
    const prisma = {
      lms_quiz_versions: {
        findFirst: jest.fn().mockResolvedValue({ policy_version_id: 'pol-1' }),
      },
      lms_quiz_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ attempt_policy_ref: 'ref-1' }),
      },
      lms_quiz_attempts: { findFirst: jest.fn().mockResolvedValue(stored) },
      $transaction: jest
        .fn()
        .mockRejectedValue(
          new DomainException(ErrorCode.VALIDATION_FAILED, 'race', {
            reason: 'CONCURRENT_TRANSITION',
          }),
        ),
    };
    // Policy still resolves null, so the transaction is not opened.
    await expect(
      finalizeAtDeadline(prisma as never, learner, attempt, now),
    ).resolves.toBe(attempt);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('exposes the disabled conflict, abandon and invalidate transitions', async () => {
    const tx = {
      lms_quiz_attempts: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    await expect(
      markAttemptConflictedTx(tx as never, learner, attempt, now),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      abandonAttemptTx(tx as never, learner, attempt, 'staff-1', now),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      invalidateAttemptTx(tx as never, learner, attempt, 'staff-1', now),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
