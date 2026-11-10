import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizAttemptsService } from './lms-quiz-attempts.service';
import type { PrismaService } from '../prisma/prisma.service';

const T = 't-1';
const X = 'org-x';
const HOUR = 3600 * 1000;

/* eslint-disable @typescript-eslint/no-explicit-any */
function fakePrisma(): any {
  const now = Date.now();
  const prisma: any = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'stud-1', organization_id: X }) },
    lms_quizzes: { findFirst: jest.fn().mockResolvedValue({ id: 'quiz-1', class_id: 'cls', subject_id: 'subj' }) },
    student_enrollments: { findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }) },
    lms_quiz_versions: { findFirst: jest.fn().mockResolvedValue({ id: 'v1', policy_version_id: 'p1',
      question_order: [{ question_id: 'q1', question_version: 1 }] }) },
    lms_quiz_policy_versions: { findFirst: jest.fn().mockResolvedValue({
      attempts_allowed: 2, duration_seconds: 600, opens_at: new Date(now - HOUR), closes_at: new Date(now + HOUR),
      opens_inclusive: true, closes_inclusive: false }) },
    lms_quiz_attempts: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([{ attempt_no: 1 }]),
      create: jest.fn().mockImplementation(({ data }) => ({ id: 'att-2', row_version: 1, ...data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_attempt_transitions: { create: jest.fn() },
    lms_questions: { findFirst: jest.fn().mockResolvedValue({ question_type: 'TRUE_FALSE', payload: {} }) },
    lms_answer_entries: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => ({ created_at: new Date(0), ...data })),
    },
    lms_quiz_audit_events: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
  return prisma;
}

function service(prisma: any, relationshipVersion: number | null = 3) {
  return new LmsQuizAttemptsService(prisma as PrismaService, {
    creatorAssignmentVersion: jest.fn(),
    learnerRelationshipVersion: jest.fn().mockResolvedValue(relationshipVersion),
  });
}

describe('FR-008 / US-71.5 atomic server-side allocation', () => {
  it('FR-008: a caller-chosen attempt number is ignored and the server allocates attempt 2 within allowance 2', async () => {
    const prisma = fakePrisma();
    const attempt = await service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1', attempt_no: 7 });
    expect(attempt.attempt_no).toBe(2);
    const data = prisma.lms_quiz_attempts.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ tenant_id: T, organization_id: X, quiz_version_id: 'v1', student_id: 'stud-1',
      attempt_no: 2, learner_relationship_version: 3, status: 'AUTHORIZED', intent_id: 'i-1' });
    expect(typeof data.monotonic_start_ms).toBe('bigint');
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({ isolationLevel: 'Serializable' });
    expect(prisma.lms_attempt_transitions.create.mock.calls[0][0].data).toMatchObject({ version_no: 1, to_status: 'AUTHORIZED' });
    expect(prisma.lms_quiz_audit_events.create).toHaveBeenCalled();
  });

  it('FR-008: the allowance is never exceeded', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findMany.mockResolvedValue([{ attempt_no: 1 }, { attempt_no: 2 }]);
    await expect(service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1' }))
      .rejects.toMatchObject({ code: ErrorCode.ATTEMPT_ALLOWANCE_EXHAUSTED });
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });

  it('US-71.5: a lost race returns the existing outcome and a replay returns the same attempt', async () => {
    const prisma = fakePrisma();
    const winner = { id: 'att-2', student_id: 'stud-1', quiz_id: 'quiz-1', quiz_version_id: 'v1', attempt_no: 2,
      status: 'AUTHORIZED', row_version: 1, started_at: new Date(0), deadline_at: new Date(600000) };
    prisma.$transaction.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002' }));
    prisma.lms_quiz_attempts.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(winner);
    await expect(service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1' })).resolves.toMatchObject({ id: 'att-2', attempt_no: 2 });
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(winner);
    await expect(service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1', attempt_no: 9 })).resolves.toMatchObject({ id: 'att-2' });
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });

  it('US-71.5: a learner outside the audience or with no relationship version gets 404 and no attempt', async () => {
    const prisma = fakePrisma();
    await expect(service(prisma, null).allocate('user', 'quiz-1', { intent_id: 'i-1' }))
      .rejects.toMatchObject({ code: ErrorCode.QUIZ_NOT_FOUND });
    prisma.student_enrollments.findFirst.mockResolvedValue(null);
    await expect(service(prisma).allocate('user', 'quiz-1', { intent_id: 'i-1' }))
      .rejects.toMatchObject({ code: ErrorCode.QUIZ_NOT_FOUND });
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });
});

describe('FR-007 / US-71.5 versioned answer entries and lifecycle', () => {
  const inProgress = (overrides: Record<string, unknown> = {}) => ({
    id: 'att-2', quiz_id: 'quiz-1', quiz_version_id: 'v1', student_id: 'stud-1', status: 'IN_PROGRESS', row_version: 2,
    started_at: new Date(Date.now() - 60000), deadline_at: new Date(Date.now() + 60000), ...overrides,
  });

  it('FR-007: out-of-order saves are kept as separate versioned entries bound to the question version', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress());
    const svc = service(prisma);
    await svc.saveAnswer('user', 'att-2', 'q1', { intent_id: 'i-2', sequence_no: 2, response_type: 'TRUE_FALSE', response: { value: true } });
    await svc.saveAnswer('user', 'att-2', 'q1', { intent_id: 'i-1', sequence_no: 1, response_type: 'TRUE_FALSE', response: { value: false } });
    const rows = prisma.lms_answer_entries.create.mock.calls.map((c: any[]) => c[0].data);
    expect(rows.map((r: any) => r.sequence_no)).toEqual([2, 1]);
    expect(rows[0]).toMatchObject({ question_version: 1, response_type: 'TRUE_FALSE', state: 'SAVED', tenant_id: T, organization_id: X });
  });

  it('FR-007: the first save moves AUTHORIZED to IN_PROGRESS as a versioned transition', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress({ status: 'AUTHORIZED', row_version: 1 }));
    await service(prisma).saveAnswer('user', 'att-2', 'q1', { intent_id: 'i-1', sequence_no: 1, response_type: 'TRUE_FALSE', response: { value: true } });
    expect(prisma.lms_quiz_attempts.updateMany.mock.calls[0][0].where).toMatchObject({ status: 'AUTHORIZED', row_version: 1, student_id: 'stud-1' });
    expect(prisma.lms_attempt_transitions.create.mock.calls[0][0].data).toMatchObject({
      version_no: 2, from_status: 'AUTHORIZED', to_status: 'IN_PROGRESS' });
  });

  it('US-71.5: a reconnect at the deadline cannot save and a duplicate sequence conflicts without losing entries', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress({ deadline_at: new Date(Date.now() - 1) }));
    await expect(service(prisma).saveAnswer('user', 'att-2', 'q1', { intent_id: 'i-9', sequence_no: 3, response_type: 'TRUE_FALSE', response: { value: true } }))
      .rejects.toMatchObject({ code: ErrorCode.ATTEMPT_NOT_ACTIVE });
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress());
    prisma.$transaction.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'P2002' }));
    await expect(service(prisma).saveAnswer('user', 'att-2', 'q1', { intent_id: 'i-8', sequence_no: 1, response_type: 'TRUE_FALSE', response: { value: true } }))
      .rejects.toMatchObject({ code: ErrorCode.ATTEMPT_ANSWER_SEQUENCE_CONFLICT });
  });

  it('US-71.5: a response of the wrong type or another learner attempt is refused', async () => {
    const prisma = fakePrisma();
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(inProgress());
    await expect(service(prisma).saveAnswer('user', 'att-2', 'q1', { intent_id: 'i-1', sequence_no: 1, response_type: 'ESSAY', response: { text: 'x' } }))
      .rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    prisma.lms_quiz_attempts.findFirst.mockResolvedValue(null);
    await expect(service(prisma).getAttempt('user', 'someone-elses')).rejects.toMatchObject({ code: ErrorCode.ATTEMPT_NOT_FOUND });
    expect(prisma.lms_quiz_attempts.findFirst.mock.calls.at(-1)[0].where).toMatchObject({ student_id: 'stud-1', tenant_id: T, organization_id: X });
  });
});
