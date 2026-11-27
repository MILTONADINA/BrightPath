import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizAttemptsService } from './lms-quiz-attempts.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  abandonAttemptTx,
  deadlineFinalStatus,
  invalidateAttemptTx,
  markAttemptConflictedTx,
  transitionAttemptTx,
} from './lms-quiz-attempt-lifecycle.helper';

const T = 't-1';
const X = 'org-x';
const HOUR = 3600 * 1000;

/* eslint-disable @typescript-eslint/no-explicit-any */
function fakePrisma(): any {
  const now = Date.now();
  const prisma: any = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'stud-1', organization_id: X }),
    },
    lms_quizzes: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'quiz-1',
          class_id: 'cls',
          subject_id: 'subj',
        }),
    },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
    },
    lms_quiz_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'v1',
          policy_version_id: 'p1',
          question_order: [{ question_id: 'q1', question_version: 1 }],
        }),
    },
    lms_quiz_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        attempts_allowed: 2,
        duration_seconds: 600,
        opens_at: new Date(now - HOUR),
        closes_at: new Date(now + HOUR),
        opens_inclusive: true,
        closes_inclusive: false,
      }),
    },
    lms_quiz_attempts: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([{ attempt_no: 1 }]),
      create: jest
        .fn()
        .mockImplementation(({ data }) => ({
          id: 'att-2',
          row_version: 1,
          ...data,
        })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_attempt_transitions: { create: jest.fn() },
    lms_questions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ question_type: 'TRUE_FALSE', payload: {} }),
    },
    lms_answer_entries: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) => ({
          created_at: new Date(0),
          ...data,
        })),
    },
    lms_quiz_audit_events: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
  return prisma;
}

function service(prisma: any, relationshipVersion: number | null = 3) {
  return new LmsQuizAttemptsService(prisma as PrismaService, {
    creatorAssignmentVersion: jest.fn(),
    learnerRelationshipVersion: jest
      .fn()
      .mockResolvedValue(relationshipVersion),
  });
}

describe('FR-008 / US-71.5 atomic server-side allocation', () => {
  it('FR-008: a caller-chosen attempt number is ignored and the server allocates attempt 2 within allowance 2', async () => {
    const prisma = fakePrisma();
    const attempt = await service(prisma).allocate('user', 'quiz-1', {
      intent_id: 'i-1',
      attempt_no: 7,
    });
    expect(attempt.attempt_no).toBe(2);
    const data = prisma.lms_quiz_attempts.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      organization_id: X,
      quiz_version_id: 'v1',
      student_id: 'stud-1',
      attempt_no: 2,
      learner_relationship_version: 3,
      status: 'AUTHORIZED',
      intent_id: 'i-1',
    });
    expect(typeof data.monotonic_start_ms).toBe('bigint');
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'Serializable',
    });
    expect(
      prisma.lms_attempt_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({ version_no: 1, to_status: 'AUTHORIZED' });
    expect(prisma.lms_quiz_audit_events.create).toHaveBeenCalled();
  });

  it('FR-008: the allowance is never exceeded', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findMany.mockResolvedValue([
      { attempt_no: 1 },
      { attempt_no: 2 },
    ]);
    await expect(
      service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1' }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTEMPT_ALLOWANCE_EXHAUSTED });
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });

  it('US-71.5: a lost race returns the existing outcome and a replay returns the same attempt', async () => {
    const prisma = fakePrisma();
    const winner = {
      id: 'att-2',
      student_id: 'stud-1',
      quiz_id: 'quiz-1',
      quiz_version_id: 'v1',
      attempt_no: 2,
      status: 'AUTHORIZED',
      row_version: 1,
      started_at: new Date(0),
      deadline_at: new Date(600000),
    };
    prisma.$transaction.mockRejectedValueOnce(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    prisma.lms_quiz_attempts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(
      service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1' }),
    ).resolves.toMatchObject({ id: 'att-2', attempt_no: 2 });
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(winner);
    await expect(
      service(prisma).allocate('user', 'quiz-1', {
        intent_id: 'i-1',
        attempt_no: 9,
      }),
    ).resolves.toMatchObject({ id: 'att-2' });
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });

  it('US-71.5: a learner outside the audience or with no relationship version gets 404 and no attempt', async () => {
    const prisma = fakePrisma();
    await expect(
      service(prisma, null).allocate('user', 'quiz-1', { intent_id: 'i-1' }),
    ).rejects.toMatchObject({ code: ErrorCode.QUIZ_NOT_FOUND });
    prisma.student_enrollments.findFirst.mockResolvedValue(null);
    await expect(
      service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1' }),
    ).rejects.toMatchObject({ code: ErrorCode.QUIZ_NOT_FOUND });
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });
});

describe('FR-007 / US-71.5 versioned answer entries and lifecycle', () => {
  const inProgress = (overrides: Record<string, unknown> = {}) => ({
    id: 'att-2',
    quiz_id: 'quiz-1',
    quiz_version_id: 'v1',
    student_id: 'stud-1',
    status: 'IN_PROGRESS',
    row_version: 2,
    started_at: new Date(Date.now() - 60000),
    deadline_at: new Date(Date.now() + 60000),
    ...overrides,
  });

  it('FR-007: out-of-order saves are kept as separate versioned entries bound to the question version', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress());
    const svc = service(prisma);
    await svc.saveAnswer('user', 'att-2', 'q1', {
      intent_id: 'i-2',
      sequence_no: 2,
      response_type: 'TRUE_FALSE',
      response: { value: true },
    });
    await svc.saveAnswer('user', 'att-2', 'q1', {
      intent_id: 'i-1',
      sequence_no: 1,
      response_type: 'TRUE_FALSE',
      response: { value: false },
    });
    const rows = prisma.lms_answer_entries.create.mock.calls.map(
      (c: any[]) => c[0].data,
    );
    expect(rows.map((r: any) => r.sequence_no)).toEqual([2, 1]);
    expect(rows[0]).toMatchObject({
      question_version: 1,
      response_type: 'TRUE_FALSE',
      state: 'SAVED',
      tenant_id: T,
      organization_id: X,
    });
  });

  it('FR-007: the first save moves AUTHORIZED to IN_PROGRESS as a versioned transition', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(
      inProgress({ status: 'AUTHORIZED', row_version: 1 }),
    );
    await service(prisma).saveAnswer('user', 'att-2', 'q1', {
      intent_id: 'i-1',
      sequence_no: 1,
      response_type: 'TRUE_FALSE',
      response: { value: true },
    });
    expect(
      prisma.lms_quiz_attempts.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      status: 'AUTHORIZED',
      row_version: 1,
      student_id: 'stud-1',
    });
    expect(
      prisma.lms_attempt_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      version_no: 2,
      from_status: 'AUTHORIZED',
      to_status: 'IN_PROGRESS',
    });
  });

  it('US-71.5: a reconnect at the deadline cannot save and a duplicate sequence conflicts without losing entries', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(
      inProgress({ deadline_at: new Date(Date.now() - 1) }),
    );
    await expect(
      service(prisma).saveAnswer('user', 'att-2', 'q1', {
        intent_id: 'i-9',
        sequence_no: 3,
        response_type: 'TRUE_FALSE',
        response: { value: true },
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTEMPT_NOT_ACTIVE });
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress());
    prisma.$transaction.mockRejectedValueOnce(
      Object.assign(new Error('dup'), { code: 'P2002' }),
    );
    await expect(
      service(prisma).saveAnswer('user', 'att-2', 'q1', {
        intent_id: 'i-8',
        sequence_no: 1,
        response_type: 'TRUE_FALSE',
        response: { value: true },
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTEMPT_ANSWER_SEQUENCE_CONFLICT,
    });
  });

  it('US-71.5: a response of the wrong type or another learner attempt is refused', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress());
    await expect(
      service(prisma).saveAnswer('user', 'att-2', 'q1', {
        intent_id: 'i-1',
        sequence_no: 1,
        response_type: 'ESSAY',
        response: { text: 'x' },
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(null);
    await expect(
      service(prisma).getAttempt('user', 'someone-elses'),
    ).rejects.toMatchObject({ code: ErrorCode.ATTEMPT_NOT_FOUND });
    expect(
      prisma.lms_quiz_attempts.findFirst.mock.calls.at(-1)[0].where,
    ).toMatchObject({ student_id: 'stud-1', tenant_id: T, organization_id: X });
  });
});

describe('FR-007 / US-71.5 lifecycle transitions, deadline finalization and receipts', () => {
  const learner = {
    tenantId: T,
    organizationId: X,
    userId: 'user',
    studentId: 'stud-1',
  };
  const attemptRow = (overrides: Record<string, unknown> = {}): any => ({
    id: 'att-2',
    tenant_id: T,
    organization_id: X,
    quiz_id: 'quiz-1',
    quiz_version_id: 'v1',
    student_id: 'stud-1',
    attempt_no: 2,
    learner_relationship_version: 3,
    status: 'IN_PROGRESS',
    row_version: 2,
    intent_id: 'i-a',
    started_at: new Date('2026-11-12T08:00:00Z'),
    deadline_at: new Date('2026-11-12T08:10:00Z'),
    monotonic_start_ms: 1000n,
    created_at: new Date(0),
    updated_at: new Date(0),
    ...overrides,
  });
  function lifecyclePrisma(): any {
    const prisma = fakePrisma();
    prisma.lms_quiz_policy_versions.findFirst.mockResolvedValue({
      local_timezone: 'Africa/Nairobi',
      calendar_version: 'gregorian-2026.1',
      attempt_policy_ref: 'school-attempt-policy-v1',
    });
    prisma.lms_attempt_receipts = { create: jest.fn() };
    prisma.lms_answer_entries = {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest
        .fn()
        .mockResolvedValue([
          {
            question_id: 'q1',
            sequence_no: 2,
            state: 'SAVED',
            response: { value: true },
            response_type: 'TRUE_FALSE',
          },
        ]),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      upsert: jest.fn(),
    };
    prisma.lms_questions.findMany = jest.fn().mockResolvedValue([]);
    prisma.lms_question_explanations = {
      findMany: jest.fn().mockResolvedValue([]),
    };
    return prisma;
  }
  const expectEntriesUntouched = (prisma: any) => {
    for (const op of [
      'create',
      'update',
      'updateMany',
      'delete',
      'deleteMany',
      'upsert',
    ]) {
      expect(prisma.lms_answer_entries[op]).not.toHaveBeenCalled();
    }
  };

  it('US-71.5: reconnect at the deadline reports deadline_passed, keeps the status unchanged (finalization undecided) and refuses a late save loudly', async () => {
    const prisma = lifecyclePrisma();
    const late = attemptRow({
      started_at: new Date(Date.now() - 600000),
      deadline_at: new Date(Date.now() - 1),
    });
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(late);
    const view = await service(prisma).getAttempt('user', 'att-2');
    expect(view.deadline_passed).toBe(true);
    expect(view.attempt.status).toBe('IN_PROGRESS');
    expect(view.answers).toEqual([
      expect.objectContaining({
        question_id: 'q1',
        sequence_no: 2,
        state: 'SAVED',
      }),
    ]);
    expect(prisma.lms_quiz_attempts.updateMany).not.toHaveBeenCalled();
    expect(prisma.lms_attempt_transitions.create).not.toHaveBeenCalled();
    expect(prisma.lms_attempt_receipts.create).not.toHaveBeenCalled();
    await expect(
      service(prisma).saveAnswer('user', 'att-2', 'q1', {
        intent_id: 'i-late',
        sequence_no: 3,
        response_type: 'TRUE_FALSE',
        response: { value: false },
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTEMPT_NOT_ACTIVE,
      details: expect.objectContaining({ deadline_passed: true }),
    });
    expectEntriesUntouched(prisma);
  });

  it('US-71.5: a save replayed after the deadline with its original intent returns the stored entry (no loss)', async () => {
    const prisma = lifecyclePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(
      attemptRow({
        deadline_at: new Date(Date.now() - 1),
        started_at: new Date(Date.now() - 600000),
      }),
    );
    prisma.lms_answer_entries.findFirst.mockResolvedValue({
      attempt_id: 'att-2',
      question_id: 'q1',
      sequence_no: 2,
      question_version: 1,
      state: 'SAVED',
      created_at: new Date(0),
    });
    await expect(
      service(prisma).saveAnswer('user', 'att-2', 'q1', {
        intent_id: 'i-2',
        sequence_no: 2,
        response_type: 'TRUE_FALSE',
        response: { value: true },
      }),
    ).resolves.toMatchObject({ sequence_no: 2, state: 'SAVED' });
    expectEntriesUntouched(prisma);
  });

  it('FR-007: deadline finalization is deny-by-default until an explicit policy field exists (O-71-attempt-finalization)', () => {
    expect(
      deadlineFinalStatus({ attempt_policy_ref: 'AUTO_SUBMIT' }),
    ).toBeNull();
    expect(deadlineFinalStatus({ attempt_policy_ref: 'EXPIRE' })).toBeNull();
  });

  it('FR-007: a terminal transition writes one versioned transition and one receipt with exact provenance', async () => {
    const prisma = lifecyclePrisma();
    const now = new Date('2026-11-12T08:10:00Z');
    const moved = await transitionAttemptTx(prisma, learner, attemptRow(), {
      to: 'EXPIRED',
      source: 'server.deadline',
      actorId: 'user',
      now,
    });
    expect(moved).toMatchObject({ status: 'EXPIRED', row_version: 3 });
    expect(prisma.lms_quiz_attempts.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        id: 'att-2',
        tenant_id: T,
        organization_id: X,
        student_id: 'stud-1',
        status: 'IN_PROGRESS',
        row_version: 2,
      },
      data: { status: 'EXPIRED', row_version: { increment: 1 } },
    });
    expect(prisma.lms_attempt_transitions.create.mock.calls[0][0].data).toEqual(
      {
        tenant_id: T,
        organization_id: X,
        attempt_id: 'att-2',
        version_no: 3,
        from_status: 'IN_PROGRESS',
        to_status: 'EXPIRED',
        actor_id: 'user',
        source: 'server.deadline',
        operation_id: 'lms.quiz.attempt.transition',
      },
    );
    const receipt = prisma.lms_attempt_receipts.create.mock.calls[0][0].data;
    expect(receipt).toMatchObject({
      tenant_id: T,
      organization_id: X,
      attempt_id: 'att-2',
      final_status: 'EXPIRED',
      submitted_at: now,
      local_value: '2026-11-12T11:10:00',
      local_timezone: 'Africa/Nairobi',
      calendar_version: 'gregorian-2026.1',
      source: 'server.deadline',
      student_id: 'stud-1',
      quiz_version_id: 'v1',
      learner_relationship_version: 3,
      started_at: new Date('2026-11-12T08:00:00Z'),
      deadline_at: new Date('2026-11-12T08:10:00Z'),
      monotonic_start_ms: 1000n,
      transition_version_no: 3,
    });
    expect(receipt.monotonic_final_ms >= receipt.monotonic_start_ms).toBe(true);
    expect(
      prisma.lms_quiz_policy_versions.findFirst.mock.calls.at(-1)[0].where,
    ).toMatchObject({ tenant_id: T, organization_id: X, id: 'p1' });
    expect(
      prisma.lms_quiz_audit_events.create.mock.calls[0][0].data,
    ).toMatchObject({ action: 'quiz.attempt_expired', subject_id: 'att-2' });
    expectEntriesUntouched(prisma);
  });

  it('US-71.5: a conflicted transition keeps every answer entry and writes no receipt; its later terminal move writes exactly one', async () => {
    const prisma = lifecyclePrisma();
    const now = new Date('2026-11-12T08:05:00Z');
    const conflicted = await markAttemptConflictedTx(
      prisma,
      learner,
      attemptRow(),
      now,
    );
    expect(conflicted.status).toBe('CONFLICTED');
    expect(prisma.lms_attempt_receipts.create).not.toHaveBeenCalled();
    const expired = await transitionAttemptTx(prisma, learner, conflicted, {
      to: 'EXPIRED',
      source: 'server.deadline',
      actorId: 'user',
      now,
    });
    await invalidateAttemptTx(prisma, learner, expired, 'staff-1', now);
    expect(
      prisma.lms_attempt_transitions.create.mock.calls.map((c: any[]) => [
        c[0].data.version_no,
        c[0].data.to_status,
      ]),
    ).toEqual([
      [3, 'CONFLICTED'],
      [4, 'EXPIRED'],
      [5, 'INVALIDATED'],
    ]);
    expect(prisma.lms_attempt_receipts.create).toHaveBeenCalledTimes(1);
    expect(
      prisma.lms_attempt_receipts.create.mock.calls[0][0].data.final_status,
    ).toBe('EXPIRED');
    expectEntriesUntouched(prisma);
  });

  it('US-71.5: AUTHORIZED can be abandoned and the lifecycle refuses moves outside the transition table', async () => {
    const prisma = lifecyclePrisma();
    const now = new Date('2026-11-12T08:01:00Z');
    await abandonAttemptTx(
      prisma,
      learner,
      attemptRow({ status: 'AUTHORIZED', row_version: 1 }),
      'staff-1',
      now,
    );
    expect(
      prisma.lms_attempt_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({ final_status: 'ABANDONED', transition_version_no: 2 });
    await expect(
      transitionAttemptTx(
        prisma,
        learner,
        attemptRow({ status: 'AUTHORIZED' }),
        { to: 'SUBMITTED', source: 'server.submission', actorId: 'user', now },
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTEMPT_NOT_ACTIVE,
      details: expect.objectContaining({ reason: 'TRANSITION_NOT_ALLOWED' }),
    });
  });

  it('FR-007: grading or result publication cannot overwrite attempt status', async () => {
    const prisma = lifecyclePrisma();
    const now = new Date('2026-11-12T08:11:00Z');
    for (const source of ['grading.result', 'result.publication']) {
      await expect(
        transitionAttemptTx(
          prisma,
          learner,
          attemptRow({ status: 'SUBMITTED', row_version: 3 }),
          { to: 'INVALIDATED', source: source as any, actorId: 'grader', now },
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.ATTEMPT_NOT_ACTIVE,
        details: expect.objectContaining({
          reason: 'SOURCE_NOT_A_LIFECYCLE_ACTOR',
        }),
      });
    }
    await expect(
      transitionAttemptTx(
        prisma,
        learner,
        attemptRow({ status: 'SUBMITTED', row_version: 3 }),
        {
          to: 'IN_PROGRESS',
          source: 'server.submission',
          actorId: 'user',
          now,
        },
      ),
    ).rejects.toMatchObject({
      details: expect.objectContaining({ reason: 'TRANSITION_NOT_ALLOWED' }),
    });
    expect(prisma.lms_quiz_attempts.updateMany).not.toHaveBeenCalled();
    prisma.lms_quiz_attempts.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      transitionAttemptTx(prisma, learner, attemptRow(), {
        to: 'EXPIRED',
        source: 'server.deadline',
        actorId: 'user',
        now,
      }),
    ).rejects.toMatchObject({
      details: expect.objectContaining({ reason: 'CONCURRENT_TRANSITION' }),
    });
    expect(prisma.lms_attempt_transitions.create).not.toHaveBeenCalled();
    expect(prisma.lms_attempt_receipts.create).not.toHaveBeenCalled();
    expectEntriesUntouched(prisma);
  });
});
