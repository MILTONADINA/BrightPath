import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizQuestionsService } from './lms-quiz-questions.service';
import { learnerAttemptProjection } from './lms-quiz-attempt.helper';
import type { PrismaService } from '../prisma/prisma.service';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest.fn(),
}));
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';

beforeEach(() => {
  (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([
    { subjectId: 'subj', parentClassId: 'cls' },
  ]);
});

const T = 't-1';
const X = 'org-x';
const QUESTIONS = ['q1', 'q2', 'q3'].map((id, i) => ({
  id,
  version_no: 1,
  position: i + 1,
  points: '1',
  accessibility: { text_alternative: id },
}));
const V1_ORDER = QUESTIONS.map((q) => ({
  question_id: q.id,
  question_version: 1,
}));

/* eslint-disable @typescript-eslint/no-explicit-any */
function fakePrisma(status: 'DRAFT' | 'PUBLISHED'): any {
  const prisma: any = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    lms_quizzes: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'quiz-1',
          class_id: 'cls',
          subject_id: 'subj',
          status,
          created_at: new Date(0),
          updated_at: new Date(0),
        }),
    },
    lms_questions: {
      findMany: jest.fn().mockResolvedValue(QUESTIONS),
      updateMany: jest.fn(),
    },
    lms_question_keys: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          QUESTIONS.map((q) => ({ question_id: q.id, version_no: 1 })),
        ),
    },
    lms_quiz_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'p1',
        max_score: '3',
        score_unit: 'points',
        score_precision: 0,
        scoring_policy_ref: 's',
        publication_policy_ref: 'p',
        timing_policy_ref: 't',
        accommodation_policy_ref: 'a0000000-0000-4000-8000-0000000acc01',
        attempts_allowed: 2,
        attempt_policy_ref: 'ap',
        delivery_policy_ref: 'd',
        integrity_policy_ref: 'i',
        explanation_policy: 'NEVER',
        duration_seconds: 600,
        opens_at: new Date('2026-11-01T08:00:00Z'),
        closes_at: new Date('2026-11-01T10:00:00Z'),
        opens_inclusive: true,
        closes_inclusive: false,
        local_timezone: 'Africa/Nairobi',
        calendar_version: 'c',
      }),
    },
    lms_quiz_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) => ({
          id: 'v2',
          created_at: new Date(0),
          ...data,
        })),
    },
    lms_quiz_audit_events: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
  return prisma;
}

function service(prisma: any) {
  return new LmsQuizQuestionsService(
    prisma as PrismaService,
    { grantedOrganizationId: jest.fn().mockResolvedValue(X) },
    {
      creatorAssignmentVersion: jest.fn().mockResolvedValue(1),
      learnerRelationshipVersion: jest.fn(),
    },
  );
}

describe('FR-006 / US-71.4 version-bound question order', () => {
  it('FR-006: a draft reorder moves positions in scope and creates no version', async () => {
    const prisma = fakePrisma('DRAFT');
    const result = await service(prisma).reorder('u', 'quiz-1', {
      intent_id: 'i-1',
      question_ids: ['q3', 'q1', 'q2'],
    });
    expect(result).toEqual({ status: 'DRAFT', version: null });
    expect(
      prisma.lms_questions.updateMany.mock.calls.map((c: any[]) => [
        c[0].where.id,
        c[0].data.position,
      ]),
    ).toEqual([
      ['q3', 1],
      ['q1', 2],
      ['q2', 3],
    ]);
    for (const call of prisma.lms_questions.updateMany.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: T,
        organization_id: X,
        quiz_id: 'quiz-1',
      });
    }
    expect(prisma.lms_quiz_versions.create).not.toHaveBeenCalled();
  });

  it('US-71.4: reordering after publication creates V2 with the new order bound to question versions', async () => {
    const prisma = fakePrisma('PUBLISHED');
    prisma.lms_quiz_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 1 });
    const result = await service(prisma).reorder('u', 'quiz-1', {
      intent_id: 'i-2',
      question_ids: ['q3', 'q1', 'q2'],
    });
    const data = prisma.lms_quiz_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      version_no: 2,
      policy_version_id: 'p1',
      tenant_id: T,
      organization_id: X,
    });
    expect(data.question_order).toEqual([
      { question_id: 'q3', question_version: 1 },
      { question_id: 'q1', question_version: 1 },
      { question_id: 'q2', question_version: 1 },
    ]);
    expect(result.version?.version_no).toBe(2);
  });

  it('US-71.4: an in-progress attempt on V1 still sees Q1, Q2, Q3 after the reorder', async () => {
    const prisma = {
      lms_quiz_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            version_no: 1,
            policy_version_id: 'p1',
            question_order: V1_ORDER,
          }),
      },
      lms_quiz_policy_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            explanation_policy: 'NEVER',
            closes_at: new Date(0),
            closes_inclusive: false,
          }),
      },
      // The authoring rows now carry the V2 positions (q3 first).
      lms_questions: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            ['q3', 'q1', 'q2'].map((id) => ({
              id,
              question_type: 'TRUE_FALSE',
              version_no: 1,
              prompt: id,
              points: '1',
              payload: {},
              accessibility: { text_alternative: id },
            })),
          ),
      },
      lms_answer_entries: { findMany: jest.fn().mockResolvedValue([]) },
      lms_question_explanations: { findMany: jest.fn() },
    };
    const attempt = {
      id: 'a1',
      quiz_id: 'quiz-1',
      quiz_version_id: 'v1',
      attempt_no: 1,
      status: 'IN_PROGRESS',
      row_version: 2,
      started_at: new Date('2026-11-01T08:00:00Z'),
      deadline_at: new Date('2026-11-01T08:30:00Z'),
    } as never;
    const view = await learnerAttemptProjection(
      prisma as unknown as PrismaService,
      { tenantId: T, organizationId: X, userId: 'u', studentId: 's' },
      attempt,
      new Date('2026-11-01T08:10:00Z'),
    );
    expect(view.questions.map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);
    expect(
      prisma.lms_quiz_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: 'v1', tenant_id: T, organization_id: X });
  });

  it('FR-006: a reorder that is not a permutation of the current questions is refused', async () => {
    const prisma = fakePrisma('PUBLISHED');
    await expect(
      service(prisma).reorder('u', 'quiz-1', {
        intent_id: 'i-3',
        question_ids: ['q1', 'q2'],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    expect(prisma.lms_quiz_versions.create).not.toHaveBeenCalled();
  });
});
