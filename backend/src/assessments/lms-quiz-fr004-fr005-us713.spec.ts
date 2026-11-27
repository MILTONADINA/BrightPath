import { ErrorCode } from '../common/errors/error-codes';
import { payloadContainsCanary } from '../common/graph-lms-quiz-model-policy-helper';
import { LmsQuizKeysService } from './lms-quiz-keys.service';
import {
  learnerAttemptProjection,
  type LearnerScope,
} from './lms-quiz-attempt.helper';
import type { PrismaService } from '../prisma/prisma.service';

const T = 't-1';
const X = 'org-x';
const CANARY = 'CANARY-7d1e-KEY';
const RUBRIC_CANARY = 'CANARY-RUBRIC-55';
const EXPLAIN_CANARY = 'CANARY-EXPLAIN-91';

/* eslint-disable @typescript-eslint/no-explicit-any */
function keyPrisma(): any {
  const prisma: any = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    lms_quizzes: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'quiz-1',
          status: 'DRAFT',
          created_at: new Date(0),
          updated_at: new Date(0),
        }),
    },
    lms_questions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'q1',
        quiz_id: 'quiz-1',
        version_no: 1,
        question_type: 'MULTIPLE_CHOICE',
        payload: {
          options: [
            { id: CANARY, text: 'Right' },
            { id: 'b', text: 'Wrong' },
          ],
        },
      }),
    },
    lms_question_keys: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'key-1' }),
    },
    lms_quiz_audit_events: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
  return prisma;
}

const grants = (org: string | null) => ({
  grantedOrganizationId: jest.fn().mockResolvedValue(org),
});

describe('FR-004 protected key partition', () => {
  it('FR-004: an authorized examiner write is audited and the response never echoes the key', async () => {
    const prisma = keyPrisma();
    const svc = new LmsQuizKeysService(prisma as PrismaService, grants(X));
    const ack = await svc.writeKey('examiner', 'quiz-1', 'q1', {
      intent_id: 'i-1',
      key_payload: { correct_option_ids: [CANARY] },
      rubric_ref: RUBRIC_CANARY,
    });
    expect(ack).toEqual({ question_id: 'q1', version_no: 1, written: true });
    expect(payloadContainsCanary(ack, [CANARY, RUBRIC_CANARY])).toBe(false);
    expect(
      prisma.lms_quiz_audit_events.create.mock.calls[0][0].data,
    ).toMatchObject({ action: 'quiz.key_written' });
  });

  it('FR-004: an examiner read with a purpose returns the exact key and audits the purpose', async () => {
    const prisma = keyPrisma();
    prisma.lms_question_keys.findFirst.mockResolvedValue({
      id: 'key-1',
      version_no: 1,
      key_payload: { correct_option_ids: [CANARY] },
      rubric_ref: null,
    });
    const read = await new LmsQuizKeysService(
      prisma as PrismaService,
      grants(X),
    ).readKey('examiner', 'quiz-1', 'q1', 'MODERATION');
    expect(read.key_payload).toEqual({ correct_option_ids: [CANARY] });
    expect(
      prisma.lms_quiz_audit_events.create.mock.calls[0][0].data,
    ).toMatchObject({
      action: 'quiz.key_read',
      purpose: 'MODERATION',
      subject_id: 'key-1',
    });
  });

  it('FR-004: a learner or stale examiner (no current grant) is denied before any key read', async () => {
    const prisma = keyPrisma();
    const svc = new LmsQuizKeysService(prisma as PrismaService, grants(null));
    await expect(
      svc.readKey('learner', 'quiz-1', 'q1', 'MARKING'),
    ).rejects.toMatchObject({ code: ErrorCode.KEY_ACCESS_DENIED });
    expect(prisma.lms_question_keys.findFirst).not.toHaveBeenCalled();
    expect(prisma.lms_quiz_audit_events.create).not.toHaveBeenCalled();
  });

  it('FR-004: an essay auto key is refused and a second key for the same version conflicts', async () => {
    const prisma = keyPrisma();
    prisma.lms_questions.findFirst.mockResolvedValue({
      id: 'q2',
      quiz_id: 'quiz-1',
      version_no: 1,
      question_type: 'ESSAY',
      payload: { max_length: 100 },
    });
    const svc = new LmsQuizKeysService(prisma as PrismaService, grants(X));
    await expect(
      svc.writeKey('e', 'quiz-1', 'q2', {
        intent_id: 'i',
        key_payload: { accepted: ['x'] },
        rubric_ref: 'r',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    prisma.lms_question_keys.findFirst.mockResolvedValue({
      intent_id: 'other',
    });
    await expect(
      svc.writeKey('e', 'quiz-1', 'q2', { intent_id: 'i', rubric_ref: 'r' }),
    ).rejects.toMatchObject({ code: ErrorCode.QUIZ_INTENT_CONFLICT });
  });
});

function projectionPrisma(explanationPolicy: string, closesAt: Date): any {
  return {
    lms_quiz_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          version_no: 1,
          policy_version_id: 'p1',
          question_order: [{ question_id: 'q1', question_version: 1 }],
        }),
    },
    lms_quiz_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          explanation_policy: explanationPolicy,
          closes_at: closesAt,
          closes_inclusive: false,
        }),
    },
    lms_questions: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'q1',
          question_type: 'MULTIPLE_CHOICE',
          version_no: 1,
          prompt: 'Pick',
          points: '1',
          payload: {
            options: [
              { id: 'a', text: 'A' },
              { id: 'b', text: 'B' },
            ],
          },
          accessibility: { text_alternative: 'Pick' },
        },
      ]),
    },
    lms_answer_entries: { findMany: jest.fn().mockResolvedValue([]) },
    lms_question_explanations: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { question_id: 'q1', explanation: EXPLAIN_CANARY },
        ]),
    },
    lms_question_keys: { findMany: jest.fn(), findFirst: jest.fn() },
  };
}

const learner: LearnerScope = {
  tenantId: T,
  organizationId: X,
  userId: 'u',
  studentId: 's',
};
const attempt = {
  id: 'a1',
  quiz_id: 'quiz-1',
  quiz_version_id: 'v1',
  attempt_no: 1,
  status: 'SUBMITTED',
  row_version: 3,
  started_at: new Date('2026-11-01T08:00:00Z'),
  deadline_at: new Date('2026-11-01T08:30:00Z'),
} as never;

describe('FR-005 / US-71.3 explanation disclosure and learner canary scan', () => {
  it('FR-005: a submitted attempt sees no key, explanation or result before the policy opens', async () => {
    const prisma = projectionPrisma(
      'AFTER_WINDOW_CLOSE',
      new Date('2026-11-01T10:00:00Z'),
    );
    const view = await learnerAttemptProjection(
      prisma as PrismaService,
      learner,
      attempt,
      new Date('2026-11-01T09:00:00Z'),
    );
    expect(
      payloadContainsCanary(view, [CANARY, RUBRIC_CANARY, EXPLAIN_CANARY]),
    ).toBe(false);
    expect(view.questions[0]).not.toHaveProperty('explanation');
    expect(JSON.stringify(view)).not.toMatch(/score|result|grade/i);
    expect(prisma.lms_question_explanations.findMany).not.toHaveBeenCalled();
    expect(prisma.lms_question_keys.findMany).not.toHaveBeenCalled();
    expect(prisma.lms_question_keys.findFirst).not.toHaveBeenCalled();
  });

  it('FR-005: once the published policy opens, only the authorized explanation projection appears', async () => {
    const prisma = projectionPrisma(
      'AFTER_WINDOW_CLOSE',
      new Date('2026-11-01T10:00:00Z'),
    );
    const view = await learnerAttemptProjection(
      prisma as PrismaService,
      learner,
      attempt,
      new Date('2026-11-01T11:00:00Z'),
    );
    expect(view.questions[0]).toMatchObject({ explanation: EXPLAIN_CANARY });
    expect(payloadContainsCanary(view, [CANARY, RUBRIC_CANARY])).toBe(false);
  });

  it('US-71.3: a NEVER policy discloses nothing even after the window closes', async () => {
    const prisma = projectionPrisma('NEVER', new Date('2026-11-01T10:00:00Z'));
    const view = await learnerAttemptProjection(
      prisma as PrismaService,
      learner,
      attempt,
      new Date('2026-12-01T00:00:00Z'),
    );
    expect(payloadContainsCanary(view, [EXPLAIN_CANARY])).toBe(false);
  });
});
