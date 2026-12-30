/**
 * Branch coverage for lms-quiz-attempt-lifecycle.helper.ts around the
 * deadline finalization gate: every disabled terminal move refuses a lost
 * compare-and-set with the stored status and writes no transition row, an
 * unpassed deadline returns the attempt without any read, and a silent
 * attempt policy (deadlineFinalStatus names no status) leaves the attempt
 * unchanged and opens no transaction. The transaction and concurrent-race
 * recovery lines behind that constant (283-302) stay unreachable from a
 * spec: finalizeAtDeadline calls deadlineFinalStatus through its module-local
 * binding, so neither jest.mock factories nor spies can make it resolve.
 */
import type { lms_quiz_attempts } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import type { LearnerScope } from './lms-quiz-attempt.helper';
import type { QuizTx } from './lms-quiz-model.helper';
import {
  abandonAttemptTx,
  finalizeAtDeadline,
  invalidateAttemptTx,
  markAttemptConflictedTx,
} from './lms-quiz-attempt-lifecycle.helper';

const learner: LearnerScope = {
  tenantId: 't-1',
  organizationId: 'org-1',
  studentId: 'stu-1',
  userId: 'user-1',
};
const now = new Date('2026-05-02T00:00:00.000Z');
const attempt: lms_quiz_attempts = {
  id: 'att-1',
  tenant_id: 't-1',
  organization_id: 'org-1',
  quiz_id: 'quiz-1',
  quiz_version_id: 'ver-1',
  student_id: 'stu-1',
  attempt_no: 1,
  learner_relationship_version: 1,
  status: 'IN_PROGRESS',
  row_version: 2,
  intent_id: 'int-1',
  started_at: new Date('2026-05-01T00:00:00.000Z'),
  deadline_at: new Date('2026-05-01T00:00:00.000Z'),
  monotonic_start_ms: 0n,
  created_at: new Date('2026-05-01T00:00:00.000Z'),
  updated_at: new Date('2026-05-01T00:00:00.000Z'),
};

const mkTx = () => ({
  lms_quiz_attempts: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
  lms_attempt_transitions: { create: jest.fn() },
});

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error as DomainException;
  }
  return null;
};

type Run = (
  tx: QuizTx,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  now: Date,
) => Promise<lms_quiz_attempts>;

const runCases: Array<[string, Run]> = [
  ['CONFLICTED', (tx, l, a, n) => markAttemptConflictedTx(tx, l, a, n)],
  ['ABANDONED', (tx, l, a, n) => abandonAttemptTx(tx, l, a, 'staff-1', n)],
  ['INVALIDATED', (tx, l, a, n) => invalidateAttemptTx(tx, l, a, 'staff-1', n)],
];

describe('lms-quiz-attempt-lifecycle race and deadline branches', () => {
  it.each(runCases)(
    'a lost compare-and-set refuses the %s move with the stored status',
    async (_to, run) => {
      const tx = mkTx();
      const error = await refusal(run(asTx(tx), learner, attempt, now));
      expect(error?.code).toBe(ErrorCode.ATTEMPT_NOT_ACTIVE);
      expect(error?.getStatus()).toBe(409);
      expect(error?.details).toEqual({
        reason: 'CONCURRENT_TRANSITION',
        status: 'IN_PROGRESS',
      });
      expect(tx.lms_quiz_attempts.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'att-1',
          tenant_id: 't-1',
          organization_id: 'org-1',
          student_id: 'stu-1',
          status: 'IN_PROGRESS',
          row_version: 2,
        },
        data: {
          status: _to,
          row_version: { increment: 1 },
          updated_at: now,
        },
      });
      expect(tx.lms_attempt_transitions.create).not.toHaveBeenCalled();
    },
  );

  it('returns the attempt untouched while its deadline has not passed', async () => {
    const open = {
      ...attempt,
      deadline_at: new Date('2026-05-03T00:00:00.000Z'),
    };
    const prisma = {
      lms_quiz_versions: { findFirst: jest.fn() },
      lms_quiz_policy_versions: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    await expect(
      finalizeAtDeadline(asPrisma(prisma), learner, open, now),
    ).resolves.toBe(open);
    expect(prisma.lms_quiz_versions.findFirst).not.toHaveBeenCalled();
    expect(prisma.lms_quiz_policy_versions.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('leaves the attempt unchanged and opens no transaction while the policy names no final status', async () => {
    const prisma = {
      lms_quiz_versions: {
        findFirst: jest.fn().mockResolvedValue({ policy_version_id: 'pol-1' }),
      },
      lms_quiz_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ attempt_policy_ref: 'ref-1' }),
      },
      lms_quiz_attempts: { findFirst: jest.fn() },
      $transaction: jest.fn().mockRejectedValue(
        new DomainException(ErrorCode.VALIDATION_FAILED, 'race', {
          reason: 'CONCURRENT_TRANSITION',
        }),
      ),
    };
    await expect(
      finalizeAtDeadline(asPrisma(prisma), learner, attempt, now),
    ).resolves.toBe(attempt);
    expect(prisma.lms_quiz_versions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't-1', organization_id: 'org-1', id: 'ver-1' },
      select: { policy_version_id: true },
    });
    expect(prisma.lms_quiz_policy_versions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't-1', organization_id: 'org-1', id: 'pol-1' },
      select: { attempt_policy_ref: true },
    });
    expect(prisma.lms_quiz_attempts.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
