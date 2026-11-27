import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { transitionAttemptTx } from './lms-quiz-attempt-lifecycle.helper';
import {
  allocateAttemptTx,
  saveAnswerTx,
} from './lms-quiz-attempt-write.helper';
import * as policy from '../common/graph-lms-quiz-model-policy-helper';
import * as versions from './lms-quiz-version.helper';

jest.mock('./lms-quiz-version.helper');
jest.mock('./lms-quiz-key-answer-schema.helper', () => ({
  validateAnswerResponse: jest.fn(() => ({ ok: true })),
}));
jest.mock('../common/graph-lms-quiz-model-policy-helper', () => ({
  ...jest.requireActual('../common/graph-lms-quiz-model-policy-helper'),
  withinAvailability: jest.fn(() => true),
  attemptDeadline: jest.fn(() => new Date(Date.now() + 60_000)),
}));

const learner = {
  tenantId: 't',
  organizationId: 'o',
  userId: 'u',
  studentId: 's',
};
const attempt = (over: Record<string, unknown> = {}) =>
  ({
    id: 'a1',
    quiz_id: 'q1',
    student_id: 's',
    quiz_version_id: 'v1',
    status: 'AUTHORIZED',
    row_version: 1,
    deadline_at: new Date(Date.now() + 60_000),
    ...over,
  }) as never;
const details = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return e as DomainException;
  }
  return null;
};

describe('transitionAttemptTx guards', () => {
  const now = new Date();
  it('refuses an unknown stored or requested status', async () => {
    const err = await details(
      transitionAttemptTx({} as never, learner, attempt({ status: 'BOGUS' }), {
        to: 'SUBMITTED',
        source: 'server.submission',
        actorId: 'u',
        now,
      }),
    );
    expect(err?.code).toBe(ErrorCode.ATTEMPT_NOT_ACTIVE);
    expect(err?.details).toEqual({ reason: 'UNKNOWN_STATUS', status: 'BOGUS' });
    const err2 = await details(
      transitionAttemptTx({} as never, learner, attempt(), {
        to: 'NOPE' as never,
        source: 'server.submission',
        actorId: 'u',
        now,
      }),
    );
    expect(err2?.details).toMatchObject({ reason: 'UNKNOWN_STATUS' });
  });

  it('refuses a receipt for a terminal move when the policy cannot be resolved', async () => {
    const tx = {
      lms_quiz_attempts: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      lms_attempt_transitions: { create: jest.fn() },
      lms_quiz_versions: { findFirst: jest.fn().mockResolvedValue(null) },
      lms_quiz_policy_versions: { findFirst: jest.fn() },
    };
    const err = await details(
      transitionAttemptTx(
        tx as never,
        learner,
        attempt({ status: 'IN_PROGRESS' }),
        {
          to: 'SUBMITTED',
          source: 'server.submission',
          actorId: 'u',
          now,
        },
      ),
    );
    expect(err?.details).toMatchObject({ reason: 'POLICY_NOT_FOUND' });
    expect(tx.lms_quiz_versions.findFirst.mock.calls[0][0].where).toMatchObject(
      { tenant_id: 't', organization_id: 'o', id: 'v1' },
    );
    expect(tx.lms_quiz_policy_versions.findFirst).not.toHaveBeenCalled();
  });
});

describe('allocateAttemptTx', () => {
  const unique = Object.assign(new Error('dup'), { code: 'P2002' });
  const mkPrisma = (over: Record<string, unknown> = {}) => ({
    lms_quiz_attempts: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(),
    ...over,
  });

  it('rejects an intent already bound to another learner or quiz', async () => {
    const prisma = mkPrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue({
      student_id: 'other',
      quiz_id: 'q1',
    });
    await expect(
      allocateAttemptTx(prisma as never, learner, 'q1', 'i', 1),
    ).rejects.toBeInstanceOf(ConflictException);
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue({
      student_id: 's',
      quiz_id: 'other-quiz',
    });
    await expect(
      allocateAttemptTx(prisma as never, learner, 'q1', 'i', 1),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.lms_quiz_attempts.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't',
      organization_id: 'o',
      intent_id: 'i',
    });
  });

  it('after repeated unique races, replays its own intent', async () => {
    const own = { student_id: 's', quiz_id: 'q1', id: 'winner' };
    const prisma = mkPrisma();
    prisma.lms_quiz_attempts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValue(own);
    prisma.$transaction.mockRejectedValue(unique);
    expect(
      await allocateAttemptTx(prisma as never, learner, 'q1', 'i', 1),
    ).toBe(own);
    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
  });

  it('after repeated races with no winner, asks the client to retry', async () => {
    const prisma = mkPrisma();
    prisma.$transaction.mockRejectedValue(unique);
    expect(
      (await details(allocateAttemptTx(prisma as never, learner, 'q1', 'i', 1)))
        ?.code,
    ).toBe(ErrorCode.QUIZ_INTENT_CONFLICT);
  });

  it('rethrows non-unique failures', async () => {
    const prisma = mkPrisma();
    const boom = new Error('boom');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(
      allocateAttemptTx(prisma as never, learner, 'q1', 'i', 1),
    ).rejects.toBe(boom);
  });

  describe('allocation inside the transaction', () => {
    const run = (tx: Record<string, unknown>) => {
      const prisma = mkPrisma();
      prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
        fn(tx),
      );
      return allocateAttemptTx(prisma as never, learner, 'q1', 'i', 1);
    };
    const mkTx = (over: Record<string, unknown> = {}) => ({
      lms_quiz_policy_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            attempts_allowed: 1,
            duration_seconds: 60,
            closes_at: null,
          }),
      },
      lms_quiz_attempts: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'new' }),
      },
      lms_attempt_transitions: { create: jest.fn() },
      audit_logs: { create: jest.fn() },
      ...over,
    });

    it('refuses when the quiz has no published version or policy', async () => {
      (versions.latestQuizVersion as jest.Mock).mockResolvedValue(null);
      expect((await details(run(mkTx())))?.code).toBe(
        ErrorCode.QUIZ_NOT_PUBLISHED,
      );
      (versions.latestQuizVersion as jest.Mock).mockResolvedValue({
        id: 'v1',
        policy_version_id: 'p1',
      });
      const tx = mkTx({
        lms_quiz_policy_versions: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
      });
      expect((await details(run(tx)))?.code).toBe(ErrorCode.QUIZ_NOT_PUBLISHED);
      expect(
        tx.lms_quiz_policy_versions.findFirst.mock.calls[0][0].where,
      ).toEqual({ tenant_id: 't', organization_id: 'o', id: 'p1' });
    });

    it('refuses a closed window and an already-elapsed deadline', async () => {
      (versions.latestQuizVersion as jest.Mock).mockResolvedValue({
        id: 'v1',
        policy_version_id: 'p1',
      });
      (policy.withinAvailability as jest.Mock).mockReturnValueOnce(false);
      expect((await details(run(mkTx())))?.code).toBe(
        ErrorCode.QUIZ_WINDOW_CLOSED,
      );
      (policy.attemptDeadline as jest.Mock).mockReturnValueOnce(
        new Date(Date.now() - 1000),
      );
      const tx = mkTx();
      expect((await details(run(tx)))?.code).toBe(ErrorCode.QUIZ_WINDOW_CLOSED);
      expect(tx.lms_quiz_attempts.create).not.toHaveBeenCalled();
    });
  });
});

describe('saveAnswerTx', () => {
  const dto = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: 'i',
      sequence_no: 1,
      response_type: 'single_choice',
      response: { choice: 'a' },
      ...over,
    }) as never;
  const mkPrisma = (over: Record<string, unknown> = {}) => ({
    lms_answer_entries: { findFirst: jest.fn().mockResolvedValue(null) },
    lms_quiz_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          question_order: [{ question_id: 'qq', question_version: 2 }],
        }),
    },
    lms_questions: { findFirst: jest.fn() },
    $transaction: jest.fn(),
    ...over,
  });

  it('rejects an intent already used for another attempt, question or sequence', async () => {
    const prisma = mkPrisma();
    prisma.lms_answer_entries.findFirst.mockResolvedValue({
      attempt_id: 'other',
      question_id: 'qq',
      sequence_no: 1,
      question_version: 1,
      state: 'SAVED',
      created_at: new Date(),
    });
    await expect(
      saveAnswerTx(prisma as never, learner, attempt(), 'qq', dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.lms_answer_entries.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't',
      organization_id: 'o',
      intent_id: 'i',
    });
  });

  it('answers 404 when the question is not bound to the attempt quiz version', async () => {
    const prisma = mkPrisma();
    expect(
      (
        await details(
          saveAnswerTx(prisma as never, learner, attempt(), 'missing', dto()),
        )
      )?.code,
    ).toBe(ErrorCode.QUESTION_NOT_FOUND);
    expect(prisma.lms_questions.findFirst).not.toHaveBeenCalled();
    prisma.lms_questions.findFirst.mockResolvedValue(null);
    expect(
      (
        await details(
          saveAnswerTx(prisma as never, learner, attempt(), 'qq', dto()),
        )
      )?.code,
    ).toBe(ErrorCode.QUESTION_NOT_FOUND);
    expect(prisma.lms_questions.findFirst.mock.calls[0][0].where).toMatchObject(
      { tenant_id: 't', organization_id: 'o', id: 'qq', quiz_id: 'q1' },
    );
  });

  const ready = () => {
    const prisma = mkPrisma();
    prisma.lms_questions.findFirst.mockResolvedValue({
      question_type: 'single_choice',
      payload: {},
    });
    return prisma;
  };

  it('rethrows non-unique write failures', async () => {
    const prisma = ready();
    const boom = new Error('boom');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(
      saveAnswerTx(prisma as never, learner, attempt(), 'qq', dto()),
    ).rejects.toBe(boom);
  });

  it('on a unique race replays the same sequence or reports a sequence conflict', async () => {
    const unique = Object.assign(new Error('dup'), { code: 'P2002' });
    const prisma = ready();
    prisma.$transaction.mockRejectedValue(unique);
    prisma.lms_answer_entries.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        attempt_id: 'a1',
        question_id: 'qq',
        sequence_no: 1,
        question_version: 2,
        state: 'SAVED',
        created_at: new Date('2026-01-01T00:00:00Z'),
      });
    expect(
      await saveAnswerTx(prisma as never, learner, attempt(), 'qq', dto()),
    ).toMatchObject({
      attempt_id: 'a1',
      question_id: 'qq',
      sequence_no: 1,
      saved_at: '2026-01-01T00:00:00.000Z',
    });
    const other = ready();
    other.$transaction.mockRejectedValue(unique);
    other.lms_answer_entries.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    expect(
      (
        await details(
          saveAnswerTx(other as never, learner, attempt(), 'qq', dto()),
        )
      )?.code,
    ).toBe(ErrorCode.ATTEMPT_ANSWER_SEQUENCE_CONFLICT);
  });

  it('saves an answer, starting an authorized attempt exactly once', async () => {
    const prisma = ready();
    const tx = {
      lms_answer_entries: {
        create: jest
          .fn()
          .mockResolvedValue({
            question_version: 2,
            sequence_no: 1,
            state: 'SAVED',
            created_at: new Date('2026-01-01T00:00:00Z'),
          }),
      },
      lms_quiz_attempts: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      lms_attempt_transitions: { create: jest.fn() },
      lms_quiz_audit_events: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    const res = await saveAnswerTx(
      prisma as never,
      learner,
      attempt(),
      'qq',
      dto(),
    );
    expect(res).toMatchObject({ question_version: 2, state: 'SAVED' });
    expect(
      tx.lms_quiz_attempts.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't',
      organization_id: 'o',
      student_id: 's',
      status: 'AUTHORIZED',
    });
    expect(
      tx.lms_attempt_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({ to_status: 'IN_PROGRESS', source: 'server.first_save' });
    tx.lms_quiz_attempts.updateMany.mockResolvedValue({ count: 0 });
    tx.lms_attempt_transitions.create.mockClear();
    await saveAnswerTx(prisma as never, learner, attempt(), 'qq', dto());
    expect(tx.lms_attempt_transitions.create).not.toHaveBeenCalled();
  });

  it('refuses saves after the deadline and mismatched response types', async () => {
    const prisma = ready();
    const late = await details(
      saveAnswerTx(
        prisma as never,
        learner,
        attempt({ deadline_at: new Date(Date.now() - 1000) }),
        'qq',
        dto(),
      ),
    );
    expect(late?.code).toBe(ErrorCode.ATTEMPT_NOT_ACTIVE);
    expect(late?.details).toMatchObject({ deadline_passed: true });
    const confused = await details(
      saveAnswerTx(
        prisma as never,
        learner,
        attempt(),
        'qq',
        dto({ response_type: 'essay' }),
      ),
    );
    expect(confused?.code).toBe(ErrorCode.QUESTION_SCHEMA_INVALID);
    expect(confused?.details).toEqual({
      path: 'response_type',
      reason: 'TYPE_CONFUSION',
    });
  });
});
