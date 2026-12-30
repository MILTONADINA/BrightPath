import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizAuthoringService } from './lms-quiz-authoring.service';
import { createQuizVersion } from './lms-quiz-version.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  LmsQuizPolicyBindDto as LmsQuizPolicyBindDtoClass,
  type LmsQuizPolicyBindDto,
} from './dto/lms-quiz-model.dto';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest.fn(),
}));
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';

const T = '00000000-0000-4000-8000-000000000001';
const X = '00000000-0000-4000-8000-0000000000a1';
const Y = '00000000-0000-4000-8000-0000000000b2';
const USER = '00000000-0000-4000-8000-000000000011';
const CLASS = '00000000-0000-4000-8000-000000000021';
const SUBJECT = '00000000-0000-4000-8000-000000000031';
const INTENT = '00000000-0000-4000-8000-000000000041';

function fakePrisma(): any {
  const prisma: any = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    classes: { findFirst: jest.fn().mockResolvedValue({ organization_id: X }) },
    subjects: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ departments: { organization_id: X } }),
    },
    lms_quizzes: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => ({
        id: 'quiz-1',
        status: 'DRAFT',
        row_version: 1,
        offering_id: null,
        created_at: new Date(0),
        updated_at: new Date(0),
        ...data,
      })),
      updateMany: jest.fn(),
    },
    lms_quiz_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    lms_questions: { findMany: jest.fn().mockResolvedValue([]) },
    lms_question_keys: { findMany: jest.fn().mockResolvedValue([]) },
    lms_quiz_versions: { findFirst: jest.fn(), create: jest.fn() },
    lms_quiz_attempts: { create: jest.fn() },
    lms_quiz_audit_events: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
  return prisma;
}

function service(
  prisma: any,
  grantedOrg: string | null,
  creatorVersion: number | null,
) {
  return new LmsQuizAuthoringService(
    prisma as PrismaService,
    {
      holds: jest.fn((scope: { organizationId: string }) =>
        Promise.resolve(scope.organizationId === grantedOrg),
      ),
    },
    {
      creatorAssignmentVersion: jest.fn().mockResolvedValue(creatorVersion),
      learnerRelationshipVersion: jest.fn().mockResolvedValue(null),
    },
  );
}

const createDto = {
  intent_id: INTENT,
  title: 'Quiz 1',
  assessment_category_version: 'cat/v1',
};

beforeEach(() => {
  (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([
    { subjectId: SUBJECT, parentClassId: CLASS },
  ]);
});

describe('FR-001 / US-71.1 quiz anchor', () => {
  it('FR-001: refuses a quiz with no anchor before any quiz row or attempt exists', async () => {
    const prisma = fakePrisma();
    await expect(
      service(prisma, X, 1).create(USER, { ...createDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.QUIZ_ANCHOR_INVALID,
    });
    expect(prisma.lms_quizzes.create).not.toHaveBeenCalled();
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });

  it('FR-001: refuses a class from school X with a subject from school Y', async () => {
    const prisma = fakePrisma();
    prisma.subjects.findFirst.mockResolvedValue({
      departments: { organization_id: Y },
    });
    await expect(
      service(prisma, X, 1).create(USER, {
        ...createDto,
        class_id: CLASS,
        subject_id: SUBJECT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUIZ_ANCHOR_INVALID });
    expect(prisma.lms_quizzes.create).not.toHaveBeenCalled();
  });

  it('FR-001: refuses an offering together with a class-plus-subject', async () => {
    const prisma = fakePrisma();
    await expect(
      service(prisma, X, 1).create(USER, {
        ...createDto,
        offering_id: INTENT,
        class_id: CLASS,
        subject_id: SUBJECT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUIZ_ANCHOR_INVALID });
    expect(prisma.lms_quizzes.create).not.toHaveBeenCalled();
  });

  it('US-71.1: a valid single anchor and versioned category create a non-published draft with audit', async () => {
    const prisma = fakePrisma();
    const quiz = await service(prisma, X, 4).create(USER, {
      ...createDto,
      class_id: CLASS,
      subject_id: SUBJECT,
    });
    expect(quiz.status).toBe('DRAFT');
    expect(prisma.lms_quizzes.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      organization_id: X,
      class_id: CLASS,
      subject_id: SUBJECT,
      creator_principal_id: USER,
      creator_assignment_version: 4,
      assessment_category_version: 'cat/v1',
    });
    expect(prisma.lms_quiz_audit_events.create).toHaveBeenCalledTimes(1);
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();
  });

  it('US-71.1: no granted capability, no current assignment or no assignment version is a denial', async () => {
    const anchored = { ...createDto, class_id: CLASS, subject_id: SUBJECT };
    await expect(
      service(fakePrisma(), null, 1).create(USER, anchored),
    ).rejects.toMatchObject({
      code: ErrorCode.QUIZ_AUTHORITY_DENIED,
    });
    await expect(
      service(fakePrisma(), X, null).create(USER, anchored),
    ).rejects.toMatchObject({
      code: ErrorCode.QUIZ_AUTHORITY_DENIED,
    });
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([]);
    await expect(
      service(fakePrisma(), X, 1).create(USER, anchored),
    ).rejects.toMatchObject({
      code: ErrorCode.QUIZ_AUTHORITY_DENIED,
    });
  });

  it('US-71.1: an intent replay returns the same draft and a changed request conflicts', async () => {
    const prisma = fakePrisma();
    const anchored = { ...createDto, class_id: CLASS, subject_id: SUBJECT };
    const stored = {
      id: 'quiz-1',
      status: 'DRAFT',
      row_version: 1,
      offering_id: null,
      created_at: new Date(0),
      updated_at: new Date(0),
      creator_principal_id: USER,
      class_id: CLASS,
      subject_id: SUBJECT,
      title: 'Quiz 1',
      assessment_category_version: 'cat/v1',
    };
    prisma.lms_quizzes.findFirst.mockResolvedValue(stored);
    await expect(
      service(prisma, X, 1).create(USER, anchored),
    ).resolves.toMatchObject({ id: 'quiz-1' });
    // A reused intent with different content answers the shared registered
    // idempotency-reuse code (feature 71 FR-001, intentReused()).
    await expect(
      service(prisma, X, 1).create(USER, { ...anchored, title: 'Other' }),
    ).rejects.toMatchObject({
      status: 409,
      response: {
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      },
    });
    expect(prisma.lms_quizzes.create).not.toHaveBeenCalled();
  });
});

describe('FR-002 / US-71.1 versioned policy and publication readiness', () => {
  const storedQuiz = {
    id: 'quiz-1',
    tenant_id: T,
    organization_id: X,
    class_id: CLASS,
    subject_id: SUBJECT,
    offering_id: null,
    title: 'Quiz 1',
    assessment_category_version: 'cat/v1',
    status: 'DRAFT',
    row_version: 1,
    created_at: new Date(0),
    updated_at: new Date(0),
  };

  it('FR-002: an availability interval that does not close after it opens is refused', async () => {
    const prisma = fakePrisma();
    prisma.lms_quizzes.findFirst.mockResolvedValue(storedQuiz);
    const dto = {
      intent_id: INTENT,
      opens_at: '2026-11-01T10:00:00Z',
      closes_at: '2026-11-01T10:00:00Z',
    } as LmsQuizPolicyBindDto;
    await expect(
      service(prisma, X, 1).bindPolicy(USER, 'quiz-1', dto),
    ).rejects.toMatchObject({
      code: ErrorCode.QUIZ_PUBLICATION_REFUSED,
    });
    expect(prisma.lms_quiz_policy_versions.create).not.toHaveBeenCalled();
  });

  it('FR-002: a quiz with questions but no bound policy cannot become a version and lists every missing input', async () => {
    const prisma = fakePrisma();
    prisma.lms_questions.findMany.mockResolvedValue([
      {
        id: 'q1',
        version_no: 1,
        points: '10',
        accessibility: { text_alternative: 'alt' },
      },
    ]);
    const scope = { tenantId: T, organizationId: X, userId: USER };
    const error = await createQuizVersion(
      prisma,
      scope,
      'quiz-1',
      () => [],
      INTENT,
      true,
    ).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: ErrorCode.QUIZ_PUBLICATION_REFUSED });
    const missing = (
      error as { getResponse(): { details: { missing: string[] } } }
    ).getResponse().details.missing;
    expect(missing).toEqual(
      expect.arrayContaining([
        'SCORING_POLICY',
        'TIMING_POLICY',
        'ATTEMPT_POLICY',
        'KEY_REFERENCES',
      ]),
    );
    expect(prisma.lms_quiz_versions.create).not.toHaveBeenCalled();
  });

  it('FR-002: a proctoring or integrity Boolean is not accepted in place of a reviewed policy reference', async () => {
    const body = {
      intent_id: INTENT,
      max_score: '10',
      score_unit: 'points',
      score_precision: 2,
      scoring_policy_ref: 's',
      publication_policy_ref: 'p',
      timing_policy_ref: 't',
      accommodation_policy_ref: 'a0000000-0000-4000-8000-0000000acc01',
      attempt_policy_ref: 'ap',
      delivery_policy_ref: 'd',
      integrity_policy_ref: 'i',
      attempts_allowed: 1,
      explanation_policy: 'NEVER',
      duration_seconds: 600,
      opens_at: '2026-11-01T08:00:00Z',
      closes_at: '2026-11-01T10:00:00Z',
      opens_inclusive: true,
      closes_inclusive: false,
      local_timezone: 'Africa/Nairobi',
      calendar_version: 'cal/2026',
    };
    const options = { whitelist: true, forbidNonWhitelisted: true };
    expect(
      await validate(plainToInstance(LmsQuizPolicyBindDtoClass, body), options),
    ).toHaveLength(0);
    const withBoolean = await validate(
      plainToInstance(LmsQuizPolicyBindDtoClass, {
        ...body,
        proctoring_enabled: true,
      }),
      options,
    );
    expect(withBoolean.map((e) => e.property)).toContain('proctoring_enabled');
    const noTiming = await validate(
      plainToInstance(LmsQuizPolicyBindDtoClass, {
        ...body,
        timing_policy_ref: true,
      }),
      options,
    );
    expect(noTiming.map((e) => e.property)).toContain('timing_policy_ref');
    const floatScore = await validate(
      plainToInstance(LmsQuizPolicyBindDtoClass, { ...body, max_score: 10.5 }),
      options,
    );
    expect(floatScore.map((e) => e.property)).toContain('max_score');
  });
});
