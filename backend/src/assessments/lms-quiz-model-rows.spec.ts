import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import { payloadContainsCanary } from '../common/graph-lms-quiz-model-policy-helper';
import { LmsQuizAuthoringService } from './lms-quiz-authoring.service';
import { LmsQuizAttemptsService } from './lms-quiz-attempts.service';
import { LmsQuizKeysService } from './lms-quiz-keys.service';
import { LmsQuizQuestionsService } from './lms-quiz-questions.service';
import {
  createQuizVersion,
  latestQuizVersion,
} from './lms-quiz-version.helper';
import { assertQuestionAuthorable } from './lms-quiz-question-guard';
import {
  validateAccessibility,
  validateQuestionPayload,
} from './lms-quiz-question-schema.helper';
import { validateKeyPayload } from './lms-quiz-key-answer-schema.helper';
import {
  abandonAttemptTx,
  invalidateAttemptTx,
  markAttemptConflictedTx,
  transitionAttemptTx,
} from './lms-quiz-attempt-lifecycle.helper';
import {
  LmsQuizKeyReadQueryDto,
  type LmsQuizQuestionCreateDto,
} from './dto/lms-quiz-model.dto';
import type { PrismaService } from '../prisma/prisma.service';
import { Logger } from '@nestjs/common';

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
const SCOPE = { tenantId: T, organizationId: X, userId: USER };
const MC = {
  options: [
    { id: 'a', text: 'Alpha' },
    { id: 'b', text: 'Beta' },
  ],
};
const K = 'cnry-k1';
const R = 'cnry-r1';
const E = 'cnry-e1';

const policyRow = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  max_score: '10.0000',
  score_unit: 'points',
  score_precision: 2,
  scoring_policy_ref: 's',
  publication_policy_ref: 'p',
  timing_policy_ref: 't',
  accommodation_policy_ref: 'acc',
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
  ...over,
});
const question = (
  id: string,
  points: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  version_no: 1,
  position: 1,
  points,
  accessibility: { text_alternative: id },
  ...over,
});

/** Publication fixture: every table the readiness query and version insert touch. */
function publishPrisma(questions: any[], policy: any, keyed = true): any {
  const versions: any[] = [];
  const prisma: any = {
    lms_quiz_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(policy),
    },
    lms_questions: { findMany: jest.fn().mockResolvedValue(questions) },
    lms_question_keys: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          keyed
            ? questions.map((q) => ({ question_id: q.id, version_no: 1 }))
            : [],
        ),
    },
    lms_quiz_versions: {
      findFirst: jest.fn().mockImplementation(({ where }: any) => {
        if (where.intent_id)
          return Promise.resolve(
            versions.find((v) => v.intent_id === where.intent_id) ?? null,
          );
        return Promise.resolve(
          where.id
            ? (versions.find((v) => v.id === where.id) ?? null)
            : (versions[versions.length - 1] ?? null),
        );
      }),
      create: jest.fn().mockImplementation(({ data }: any) => {
        const row = {
          id: `v${data.version_no}`,
          created_at: new Date(0),
          ...data,
        };
        versions.push(row);
        return Promise.resolve(row);
      }),
    },
    lms_quiz_audit_events: { create: jest.fn() },
  };
  prisma.versions = versions;
  return prisma;
}

const missingOf = (error: any): string[] => error.getResponse().details.missing;
const orderOf = (qs: ReadonlyArray<{ id: string; version_no: number }>) =>
  qs.map((q) => ({ question_id: q.id, question_version: q.version_no }));

function authoring(prisma: any, org: string | null = X) {
  return new LmsQuizAuthoringService(
    prisma as PrismaService,
    {
      holds: jest.fn((scope: { organizationId: string }) =>
        Promise.resolve(scope.organizationId === org),
      ),
    },
    {
      creatorAssignmentVersion: jest.fn().mockResolvedValue(4),
      learnerRelationshipVersion: jest.fn(),
    },
  );
}

beforeEach(() => {
  (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([
    { subjectId: SUBJECT, parentClassId: CLASS },
  ]);
});

describe('BPB-LMS-QUIZ-MODEL row proofs (feature 71)', () => {
  // ROW RECORD 0642 FR-001: open item O-71-offering-anchor. A tertiary offering anchor is refused (OFFERING_SCOPE_UNRESOLVED), so the offering-only happy path is NOT proven here; only class+subject drafts are. A missing/unversioned assessment_category_version refusal is not exercised in this spec.
  it('BP-BLUEPRINT-0642-001 FR-001: no anchor, cross-school and double anchors are refused before any row; a single anchor drafts with the school derived from it', async () => {
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: X }),
      },
      subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ departments: { organization_id: Y } }),
      },
      lms_quizzes: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }: any) => ({
          id: 'quiz-1',
          status: 'DRAFT',
          row_version: 1,
          offering_id: null,
          created_at: new Date(0),
          updated_at: new Date(0),
          ...data,
        })),
      },
      lms_quiz_attempts: { create: jest.fn() },
      lms_quiz_audit_events: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
    const base = {
      intent_id: INTENT,
      title: 'Quiz 1',
      assessment_category_version: 'cat/v1',
    };
    const reasonOf = async (dto: any) => {
      const error: any = await authoring(prisma)
        .create(USER, dto)
        .catch((e: unknown) => e);
      expect(error).toMatchObject({ code: ErrorCode.QUIZ_ANCHOR_INVALID });
      return error.getResponse().details.reason;
    };
    expect(await reasonOf({ ...base })).toBe('NO_ANCHOR');
    expect(
      await reasonOf({ ...base, class_id: CLASS, subject_id: SUBJECT }),
    ).toBe('CROSS_SCHOOL');
    expect(
      await reasonOf({
        ...base,
        offering_id: INTENT,
        class_id: CLASS,
        subject_id: SUBJECT,
      }),
    ).toBe('MULTIPLE_ANCHORS');
    prisma.classes.findFirst.mockResolvedValue(null); // class of another tenant is invisible
    expect(
      await reasonOf({ ...base, class_id: CLASS, subject_id: SUBJECT }),
    ).toBe('ANCHOR_NOT_IN_SCOPE');
    expect(prisma.classes.findFirst.mock.calls.at(-1)[0].where).toMatchObject({
      tenant_id: T,
    });
    expect(prisma.lms_quizzes.create).not.toHaveBeenCalled();
    expect(prisma.lms_quiz_attempts.create).not.toHaveBeenCalled();

    prisma.classes.findFirst.mockResolvedValue({ organization_id: X });
    prisma.subjects.findFirst.mockResolvedValue({
      departments: { organization_id: X },
    });
    const draft = await authoring(prisma).create(USER, {
      ...base,
      class_id: CLASS,
      subject_id: SUBJECT,
    });
    expect(draft.status).toBe('DRAFT');
    expect(prisma.lms_quizzes.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      organization_id: X,
      class_id: CLASS,
      subject_id: SUBJECT,
      assessment_category_version: 'cat/v1',
      creator_principal_id: USER,
      creator_assignment_version: 4,
    });
  });

  it('BP-BLUEPRINT-0643-001 FR-002: publication lists every missing policy input, refuses a nullable duration and stale creator, and a fully bound quiz publishes', async () => {
    const questions = [question('q1', '10')];
    const empty = await createQuizVersion(
      publishPrisma(questions, null),
      SCOPE,
      'quiz-1',
      orderOf,
      INTENT,
      true,
    ).catch((e: unknown) => e);
    expect(empty).toMatchObject({ code: ErrorCode.QUIZ_PUBLICATION_REFUSED });
    expect(missingOf(empty)).toEqual(
      expect.arrayContaining([
        'SCORING_POLICY',
        'PUBLICATION_POLICY',
        'TIMING_POLICY',
        'ATTEMPT_POLICY',
        'DELIVERY_POLICY',
        'INTEGRITY_POLICY',
        'SCORE',
        'AVAILABILITY_INTERVAL',
      ]),
    );

    const nullable = publishPrisma(
      questions,
      policyRow({ duration_seconds: null, timing_policy_ref: ' ' }),
    );
    const refused = await createQuizVersion(
      nullable,
      SCOPE,
      'quiz-1',
      orderOf,
      INTENT,
      true,
    ).catch((e: unknown) => e);
    expect(missingOf(refused)).toEqual(
      expect.arrayContaining(['DURATION', 'TIMING_POLICY']),
    );
    const ambiguous = publishPrisma(
      questions,
      policyRow({ closes_at: new Date('2026-11-01T08:00:00Z') }),
    );
    expect(
      missingOf(
        await createQuizVersion(
          ambiguous,
          SCOPE,
          'quiz-1',
          orderOf,
          INTENT,
          true,
        ).catch((e: unknown) => e),
      ),
    ).toContain('AVAILABILITY_INTERVAL');
    const stale = await createQuizVersion(
      publishPrisma(questions, policyRow()),
      SCOPE,
      'quiz-1',
      orderOf,
      INTENT,
      false,
    ).catch((e: unknown) => e);
    expect(missingOf(stale)).toEqual(['CREATOR_AUTHORITY']);
    expect(nullable.lms_quiz_versions.create).not.toHaveBeenCalled();

    const ok = publishPrisma(questions, policyRow());
    const version: any = await createQuizVersion(
      ok,
      SCOPE,
      'quiz-1',
      orderOf,
      INTENT,
      true,
    );
    expect(version).toMatchObject({
      version_no: 1,
      policy_version_id: 'p1',
      tenant_id: T,
      organization_id: X,
    });
    expect(
      ok.lms_quiz_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: X, quiz_id: 'quiz-1' });

    // No Boolean or SDK flag can stand in for a reviewed proctoring policy.
    const { LmsQuizPolicyBindDto } = await import('./dto/lms-quiz-model.dto');
    const errors = await validate(
      plainToInstance(LmsQuizPolicyBindDto, {
        intent_id: INTENT,
        proctoring_enabled: true,
        provider_sdk: 'x',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['proctoring_enabled', 'provider_sdk']),
    );
  });

  it('BP-BLUEPRINT-0644-001 FR-003: type confusion, missing parts and fractional totals above the maximum are refused; exact fractions reconcile', async () => {
    expect(
      validateQuestionPayload('MATCHING', 'Match', { ...MC }),
    ).toMatchObject({ ok: false });
    expect(
      validateQuestionPayload(
        'TRUE_FALSE',
        'Q',
        MC.options.length
          ? { options: [...MC.options, { id: 'c', text: 'C' }] }
          : {},
      ),
    ).toMatchObject({ ok: false, reason: 'TYPE_CONFUSION' });
    expect(validateQuestionPayload('MULTIPLE_CHOICE', ' ', MC)).toMatchObject({
      ok: false,
      path: 'prompt',
    });
    expect(
      validateQuestionPayload('FILL_IN_THE_BLANK', 'Q', {
        template: 'no blanks',
        blanks: [{ id: 'b1' }],
      }),
    ).toMatchObject({ ok: false, reason: 'BLANK_MISMATCH' });
    expect(
      validateKeyPayload(
        'MULTIPLE_CHOICE',
        MC,
        { correct_option_ids: ['zz'] },
        null,
      ),
    ).toMatchObject({ ok: false });
    expect(validateAccessibility('MULTIPLE_CHOICE', MC, {})).toMatchObject({
      ok: false,
      path: 'accessibility.text_alternative',
    });
    expect(
      validateAccessibility('MULTIPLE_CHOICE', MC, {
        text_alternative: 'alt',
        locales: {
          sw: {
            prompt: 'p',
            payload: {
              options: [
                { id: 'a', text: 'A' },
                { id: 'x', text: 'X' },
              ],
            },
          },
        },
      }),
    ).toMatchObject({ ok: false, reason: 'SEMANTICS_DIFFER' });

    const tx: any = {
      lms_quiz_policy_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ max_score: '10.0000', score_precision: 2 }),
      },
    };
    const logger = new Logger('t');
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const dto = (over: Record<string, unknown>) =>
      ({
        intent_id: 'i',
        question_type: 'MULTIPLE_CHOICE',
        prompt: 'Q',
        payload: MC,
        accessibility: { text_alternative: 'Q' },
        points: '5.5',
        ...over,
      }) as LmsQuizQuestionCreateDto;
    const existing = [{ points: '4.25' }, { points: '0.25' }]; // 4.50 so far
    await expect(
      assertQuestionAuthorable(
        tx,
        SCOPE,
        'quiz',
        dto({ points: '5.5' }),
        existing,
        logger,
      ),
    ).resolves.toBeUndefined(); // exactly 10.00
    await expect(
      assertQuestionAuthorable(
        tx,
        SCOPE,
        'quiz',
        dto({ points: '5.51' }),
        existing,
        logger,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_POINTS_MISMATCH }); // 10.01
    await expect(
      assertQuestionAuthorable(
        tx,
        SCOPE,
        'quiz',
        dto({ question_type: 'MATCHING' }),
        existing,
        logger,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    await expect(
      assertQuestionAuthorable(
        tx,
        SCOPE,
        'quiz',
        dto({ points: '0' }),
        existing,
        logger,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });

    // At publication the exact total decides: 10.01 against 10.00 is refused, 10.00 publishes.
    const over = [
      question('q1', '5.5'),
      question('q2', '4.25'),
      question('q3', '0.26'),
    ];
    expect(
      missingOf(
        await createQuizVersion(
          publishPrisma(over, policyRow()),
          SCOPE,
          'quiz-1',
          orderOf,
          INTENT,
          true,
        ).catch((e: unknown) => e),
      ),
    ).toEqual(['POINTS_RECONCILED']);
    const exact = [
      question('q1', '5.5'),
      question('q2', '4.25'),
      question('q3', '0.25'),
    ];
    await expect(
      createQuizVersion(
        publishPrisma(exact, policyRow()),
        SCOPE,
        'quiz-1',
        orderOf,
        INTENT,
        true,
      ),
    ).resolves.toMatchObject({ version_no: 1 });
    expect(
      missingOf(
        await createQuizVersion(
          publishPrisma(exact, policyRow(), false),
          SCOPE,
          'quiz-1',
          orderOf,
          INTENT,
          true,
        ).catch((e: unknown) => e),
      ),
    ).toEqual(['KEY_REFERENCES']);
  });

  // ROW RECORD 0645 FR-004: partial scope. This spec proves zero canaries in learner API payloads and the key write ack only; the offline-package/source-map/cache scan is proven by the offline-quiz service test, not here.
  it('BP-BLUEPRINT-0645-001 FR-004: keys and rubrics never reach a learner payload; only a current examiner with an allowed purpose reads them, audited', async () => {
    const keyRow = {
      id: 'key-1',
      version_no: 1,
      key_payload: { correct_option_ids: [K] },
      rubric_ref: R,
    };
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      lms_quizzes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'quiz-1',
          organization_id: X,
          status: 'PUBLISHED',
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
              { id: K, text: 'Right' },
              { id: 'b', text: 'Wrong' },
            ],
          },
        }),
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
            key_payload: { correct_option_ids: [K] },
            rubric_ref: R,
            correct_answer: K,
          },
        ]),
      },
      lms_question_keys: {
        findFirst: jest.fn().mockResolvedValue(keyRow),
        findMany: jest.fn().mockResolvedValue([keyRow]),
        create: jest.fn().mockResolvedValue({ id: 'key-1' }),
      },
      lms_quiz_versions: {
        findFirst: jest.fn().mockResolvedValue({
          version_no: 1,
          policy_version_id: 'p1',
          question_order: [{ question_id: 'q1', question_version: 1 }],
        }),
      },
      lms_quiz_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          explanation_policy: 'NEVER',
          closes_at: new Date(0),
          closes_inclusive: false,
        }),
      },
      lms_answer_entries: { findMany: jest.fn().mockResolvedValue([]) },
      lms_question_explanations: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ question_id: 'q1', explanation: E }]),
      },
      lms_quiz_audit_events: { create: jest.fn() },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stud-1', organization_id: X }),
      },
      lms_quiz_attempts: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'a1',
          quiz_id: 'quiz-1',
          quiz_version_id: 'v1',
          student_id: 'stud-1',
          attempt_no: 1,
          status: 'IN_PROGRESS',
          row_version: 2,
          started_at: new Date(Date.now() - 1000),
          deadline_at: new Date(Date.now() + 600000),
        }),
      },
    };
    prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
    const grant = (org: string | null) => ({
      holds: jest.fn((scope: { organizationId: string }) =>
        Promise.resolve(scope.organizationId === org),
      ),
    });
    const canaries = [K, R, E];

    // Learner path: the attempt view is scanned with canaries seeded everywhere the partition could leak.
    const learnerSvc = new LmsQuizAttemptsService(prisma as PrismaService, {
      creatorAssignmentVersion: jest.fn(),
      learnerRelationshipVersion: jest.fn(),
    });
    const before = await learnerSvc.getAttempt(USER, 'a1');
    expect(payloadContainsCanary(before, canaries)).toBe(false);
    expect(Object.keys(before.questions[0])).not.toEqual(
      expect.arrayContaining(['key_payload', 'rubric_ref', 'correct_answer']),
    );
    expect(prisma.lms_question_keys.findMany).not.toHaveBeenCalled();
    expect(prisma.lms_question_keys.findFirst).not.toHaveBeenCalled();

    // Examiner write never echoes; a permitted read returns the exact key, audited with the purpose.
    prisma.lms_question_keys.findFirst.mockResolvedValueOnce(null);
    const ack = await new LmsQuizKeysService(
      prisma as PrismaService,
      grant(X),
    ).writeKey('ex', 'quiz-1', 'q1', {
      intent_id: INTENT,
      key_payload: { correct_option_ids: [K] },
      rubric_ref: R,
    });
    expect(payloadContainsCanary(ack, canaries)).toBe(false);
    const read = await new LmsQuizKeysService(
      prisma as PrismaService,
      grant(X),
    ).readKey('ex', 'quiz-1', 'q1', 'MODERATION');
    expect(read.key_payload).toEqual({ correct_option_ids: [K] });
    expect(
      prisma.lms_quiz_audit_events.create.mock.calls.at(-1)[0].data,
    ).toMatchObject({
      action: 'quiz.key_read',
      purpose: 'MODERATION',
      subject_id: 'key-1',
    });

    // After the examiner read the learner view is still canary-free.
    expect(
      payloadContainsCanary(await learnerSvc.getAttempt(USER, 'a1'), canaries),
    ).toBe(false);

    // A learner / stale examiner (no current grant) and a wrong purpose are denied.
    const reads = prisma.lms_question_keys.findFirst.mock.calls.length;
    await expect(
      new LmsQuizKeysService(prisma as PrismaService, grant(null)).readKey(
        'stale',
        'quiz-1',
        'q1',
        'MARKING',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.KEY_ACCESS_DENIED });
    expect(prisma.lms_question_keys.findFirst.mock.calls.length).toBe(reads);
    const purposeErrors = async (purpose: string) =>
      validate(plainToInstance(LmsQuizKeyReadQueryDto, { purpose }), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
    expect((await purposeErrors('CURIOSITY')).map((e) => e.property)).toEqual([
      'purpose',
    ]);
    expect(await purposeErrors('MARKING')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0646-001 FR-005: a submitted attempt discloses no key, explanation or result until the exact published policy opens, then only the explanation', async () => {
    const mk = (policy: string, closes: Date) =>
      ({
        students: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'stud-1', organization_id: X }),
        },
        profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
        lms_quiz_attempts: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'a1',
            quiz_id: 'quiz-1',
            quiz_version_id: 'v1',
            student_id: 'stud-1',
            attempt_no: 1,
            status: 'SUBMITTED',
            row_version: 3,
            started_at: new Date('2026-11-01T08:00:00Z'),
            deadline_at: new Date('2026-11-01T08:30:00Z'),
          }),
        },
        lms_quiz_versions: {
          findFirst: jest.fn().mockResolvedValue({
            version_no: 1,
            policy_version_id: 'p1',
            question_order: [{ question_id: 'q1', question_version: 1 }],
          }),
        },
        lms_quiz_policy_versions: {
          findFirst: jest.fn().mockResolvedValue({
            explanation_policy: policy,
            closes_at: closes,
            closes_inclusive: false,
          }),
        },
        lms_questions: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'q1',
              question_type: 'TRUE_FALSE',
              version_no: 1,
              prompt: 'P',
              points: '1',
              payload: {},
              accessibility: { text_alternative: 'P' },
              correct_answer: K,
            },
          ]),
        },
        lms_answer_entries: { findMany: jest.fn().mockResolvedValue([]) },
        lms_question_explanations: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ question_id: 'q1', explanation: E }]),
        },
        lms_question_keys: { findFirst: jest.fn(), findMany: jest.fn() },
      }) as any;
    const closes = new Date(Date.now() + 3600_000);
    const svc = (p: any) =>
      new LmsQuizAttemptsService(p as PrismaService, {
        creatorAssignmentVersion: jest.fn(),
        learnerRelationshipVersion: jest.fn(),
      });
    for (const policy of [
      'NEVER',
      'AFTER_WINDOW_CLOSE',
      'AFTER_RESULT_RELEASE',
    ]) {
      const prisma = mk(policy, closes);
      const view = await svc(prisma).getAttempt(USER, 'a1'); // submitted, window still open
      expect(view.attempt.status).toBe('SUBMITTED');
      expect(payloadContainsCanary(view, [K, R, E])).toBe(false);
      expect(JSON.stringify(view)).not.toMatch(
        /explanation|score|result|grade/i,
      );
      expect(prisma.lms_question_explanations.findMany).not.toHaveBeenCalled();
      expect(prisma.lms_question_keys.findMany).not.toHaveBeenCalled();
    }
    const opened = mk('AFTER_WINDOW_CLOSE', new Date(Date.now() - 1000));
    const view = await svc(opened).getAttempt(USER, 'a1');
    expect(view.questions[0]).toMatchObject({ explanation: E });
    expect(payloadContainsCanary(view, [K, R])).toBe(false);
    expect(
      opened.lms_question_explanations.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: X });
  });

  it('BP-BLUEPRINT-0647-001 FR-006: a reorder after publication makes V2 while V1 and its in-progress attempt keep the original order; new attempts resolve V2', async () => {
    const stored = [
      question('q1', '1', { position: 1 }),
      question('q2', '1', { position: 2 }),
      question('q3', '1', { position: 3 }),
    ];
    const prisma = publishPrisma(stored, policyRow({ max_score: '3.0000' }));
    prisma.lms_questions.findMany.mockImplementation(() =>
      Promise.resolve([...stored].sort((a, b) => a.position - b.position)),
    );
    prisma.lms_questions.updateMany = jest
      .fn()
      .mockImplementation(({ where, data }: any) => {
        stored.find((q) => q.id === where.id)!.position = data.position;
        return Promise.resolve({ count: 1 });
      });
    prisma.profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: T }),
    };
    prisma.lms_quizzes = {
      findFirst: jest.fn().mockResolvedValue({
        id: 'quiz-1',
        organization_id: X,
        class_id: CLASS,
        subject_id: SUBJECT,
        status: 'PUBLISHED',
        created_at: new Date(0),
        updated_at: new Date(0),
      }),
    };
    prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
    const questions = new LmsQuizQuestionsService(
      prisma as PrismaService,
      {
        holds: jest.fn((scope: { organizationId: string }) =>
          Promise.resolve(scope.organizationId === X),
        ),
      },
      {
        creatorAssignmentVersion: jest.fn().mockResolvedValue(1),
        learnerRelationshipVersion: jest.fn(),
      },
    );
    await createQuizVersion(prisma, SCOPE, 'quiz-1', orderOf, 'i-v1', true); // V1: q1, q2, q3
    const v1Snapshot = JSON.stringify(prisma.versions[0].question_order);
    const result = await questions.reorder(USER, 'quiz-1', {
      intent_id: 'i-v2',
      question_ids: ['q3', 'q1', 'q2'],
    });
    expect(result.version?.version_no).toBe(2);
    expect(prisma.versions).toHaveLength(2);
    expect(JSON.stringify(prisma.versions[0].question_order)).toBe(v1Snapshot); // immutable V1
    expect(
      prisma.versions[1].question_order.map((o: any) => o.question_id),
    ).toEqual(['q3', 'q1', 'q2']);
    expect(prisma.lms_quiz_versions.updateMany).toBeUndefined();

    // The in-progress attempt is bound to V1 and still sees q1, q2, q3 although question rows moved.
    const attemptPrisma = {
      ...prisma,
      profiles: prisma.profiles,
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stud-1', organization_id: X }),
      },
      lms_quiz_attempts: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'a1',
          quiz_id: 'quiz-1',
          quiz_version_id: 'v1',
          student_id: 'stud-1',
          attempt_no: 1,
          status: 'IN_PROGRESS',
          row_version: 2,
          started_at: new Date(Date.now() - 1000),
          deadline_at: new Date(Date.now() + 600000),
        }),
      },
      lms_questions: {
        findMany: jest.fn().mockResolvedValue(
          stored.map((q) => ({
            ...q,
            question_type: 'TRUE_FALSE',
            prompt: q.id,
            payload: {},
          })),
        ),
      },
      lms_answer_entries: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const view = await new LmsQuizAttemptsService(attemptPrisma as any, {
      creatorAssignmentVersion: jest.fn(),
      learnerRelationshipVersion: jest.fn(),
    }).getAttempt(USER, 'a1');
    expect(view.version_no).toBe(1);
    expect(view.questions.map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);
    expect(
      attemptPrisma.lms_quiz_versions.findFirst.mock.calls.at(-1)[0].where,
    ).toMatchObject({ id: 'v1', tenant_id: T, organization_id: X });
    // A new attempt resolves the latest version, V2, with the reordered sequence.
    const latest: any = await latestQuizVersion(prisma, SCOPE, 'quiz-1');
    expect(latest.version_no).toBe(2);
    expect(latest.question_order.map((o: any) => o.question_id)).toEqual([
      'q3',
      'q1',
      'q2',
    ]);
  });

  // ROW RECORD 0648 FR-007: BLOCKED/NOT PROVEN. deadlineFinalStatus() returns null until the owner decides which attempt-policy field selects auto-submit vs expire (O-71-attempt-finalization); reconnect therefore keeps IN_PROGRESS with deadline_passed. Lifecycle states are driven only through the real helper.
  it('BP-BLUEPRINT-0648-001 FR-007: concurrent out-of-order saves persist as versioned entries, deadline reconnect refuses a late save without loss, receipts carry provenance and grading cannot move state', async () => {
    const entries: any[] = [];
    const learner = {
      tenantId: T,
      organizationId: X,
      userId: 'user',
      studentId: 'stud-1',
    };
    const attempt: any = {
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
      started_at: new Date(Date.now() - 60000),
      deadline_at: new Date(Date.now() + 60000),
      monotonic_start_ms: 1000n,
      created_at: new Date(0),
      updated_at: new Date(0),
    };
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stud-1', organization_id: X }),
      },
      lms_quiz_attempts: {
        findFirst: jest
          .fn()
          .mockImplementation(() => Promise.resolve({ ...attempt })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      lms_quiz_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'v1',
          policy_version_id: 'p1',
          version_no: 1,
          question_order: [{ question_id: 'q1', question_version: 1 }],
        }),
      },
      lms_quiz_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          explanation_policy: 'NEVER',
          closes_at: new Date(0),
          closes_inclusive: false,
          local_timezone: 'Africa/Nairobi',
          calendar_version: 'cal',
          attempt_policy_ref: 'ap',
        }),
      },
      lms_questions: {
        findFirst: jest.fn().mockResolvedValue({
          question_type: 'TRUE_FALSE',
          payload: {},
          version_no: 1,
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      lms_answer_entries: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve(
              entries.find((e) => e.intent_id === where.intent_id) ?? null,
            ),
          ),
        findMany: jest
          .fn()
          .mockImplementation(() =>
            Promise.resolve(entries.map((e) => ({ ...e }))),
          ),
        create: jest.fn().mockImplementation(({ data }: any) => {
          if (
            entries.some(
              (e) =>
                e.attempt_id === data.attempt_id &&
                e.question_id === data.question_id &&
                e.sequence_no === data.sequence_no,
            )
          ) {
            return Promise.reject(
              Object.assign(new Error('dup'), { code: 'P2002' }),
            );
          }
          const row = { created_at: new Date(0), ...data };
          entries.push(row);
          return Promise.resolve(row);
        }),
      },
      lms_attempt_transitions: { create: jest.fn() },
      lms_attempt_receipts: { create: jest.fn() },
      lms_question_explanations: { findMany: jest.fn().mockResolvedValue([]) },
      lms_quiz_audit_events: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn((fn: (tx: any) => unknown) => fn(prisma));
    const svc = new LmsQuizAttemptsService(prisma as PrismaService, {
      creatorAssignmentVersion: jest.fn(),
      learnerRelationshipVersion: jest.fn(),
    });
    const save = (seq: number, value: boolean, intent = `i-${seq}`) =>
      svc.saveAnswer('user', 'att-2', 'q1', {
        intent_id: intent,
        sequence_no: seq,
        response_type: 'TRUE_FALSE',
        response: { value },
      });
    await Promise.all([save(3, true), save(1, false), save(2, true)]); // arrive out of order, concurrently
    const duplicate = await save(2, false, 'i-dup').catch((e: unknown) => e); // other intent, same sequence slot
    expect(duplicate).toMatchObject({
      code: ErrorCode.ATTEMPT_ANSWER_SEQUENCE_CONFLICT,
    });
    expect(entries.map((e) => e.sequence_no).sort()).toEqual([1, 2, 3]);
    expect(
      entries.every(
        (e) =>
          e.question_version === 1 &&
          e.response_type === 'TRUE_FALSE' &&
          e.state === 'SAVED' &&
          e.tenant_id === T &&
          e.organization_id === X &&
          e.attempt_id === 'att-2',
      ),
    ).toBe(true);

    // App killed; the learner reconnects at the deadline: entries survive, the late save is refused loudly.
    attempt.deadline_at = new Date(Date.now() - 1);
    const reconnect = await svc.getAttempt('user', 'att-2');
    expect(reconnect.deadline_passed).toBe(true);
    // The view shows the latest entry per question; every entry stays stored.
    expect(reconnect.answers).toEqual([
      expect.objectContaining({
        question_id: 'q1',
        sequence_no: 3,
        state: 'SAVED',
      }),
    ]);
    await expect(save(4, true)).rejects.toMatchObject({
      code: ErrorCode.ATTEMPT_NOT_ACTIVE,
      details: expect.objectContaining({ deadline_passed: true }),
    });
    expect(entries).toHaveLength(3);

    // Explicit terminal status with exact provenance; conflicted keeps entries; grading cannot overwrite.
    const now = new Date('2026-11-12T08:10:00Z');
    const row = {
      ...attempt,
      started_at: new Date('2026-11-12T08:00:00Z'),
      deadline_at: new Date('2026-11-12T08:10:00Z'),
    };
    const conflicted = await markAttemptConflictedTx(prisma, learner, row, now);
    expect(conflicted.status).toBe('CONFLICTED');
    expect(prisma.lms_attempt_receipts.create).not.toHaveBeenCalled();
    const expired = await transitionAttemptTx(prisma, learner, conflicted, {
      to: 'EXPIRED',
      source: 'server.deadline',
      actorId: 'user',
      now,
    });
    expect(expired.status).toBe('EXPIRED');
    expect(
      prisma.lms_attempt_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
      attempt_id: 'att-2',
      student_id: 'stud-1',
      quiz_version_id: 'v1',
      learner_relationship_version: 3,
      final_status: 'EXPIRED',
      submitted_at: now,
      local_timezone: 'Africa/Nairobi',
      calendar_version: 'cal',
      source: 'server.deadline',
      started_at: row.started_at,
      deadline_at: row.deadline_at,
      monotonic_start_ms: 1000n,
    });
    expect(
      prisma.lms_attempt_transitions.create.mock.calls.map(
        (c: any[]) => c[0].data.to_status,
      ),
    ).toEqual(['CONFLICTED', 'EXPIRED']);
    await expect(
      transitionAttemptTx(
        prisma,
        learner,
        { ...expired, status: 'SUBMITTED' },
        {
          to: 'INVALIDATED',
          source: 'grading.result' as any,
          actorId: 'g',
          now,
        },
      ),
    ).rejects.toMatchObject({
      details: expect.objectContaining({
        reason: 'SOURCE_NOT_A_LIFECYCLE_ACTOR',
      }),
    });
    // The remaining lifecycle states are driven through the same real helper (FR-007 states are versioned, independent of grading).
    const receiptsBefore = prisma.lms_attempt_receipts.create.mock.calls.length;
    const started = await transitionAttemptTx(
      prisma,
      learner,
      { ...row, status: 'AUTHORIZED', row_version: 0 },
      { to: 'IN_PROGRESS', source: 'server.submission', actorId: 'user', now },
    );
    expect(started).toMatchObject({ status: 'IN_PROGRESS', row_version: 1 });
    const abandoned = await abandonAttemptTx(
      prisma,
      learner,
      started,
      'staff-1',
      now,
    );
    expect(abandoned).toMatchObject({ status: 'ABANDONED', row_version: 2 });
    const invalidated = await invalidateAttemptTx(
      prisma,
      learner,
      abandoned,
      'staff-1',
      now,
    );
    expect(invalidated).toMatchObject({
      status: 'INVALIDATED',
      row_version: 3,
    });
    expect(
      prisma.lms_attempt_transitions.create.mock.calls
        .slice(2)
        .map((c: any[]) => [
          c[0].data.to_status,
          c[0].data.version_no,
          c[0].data.source,
        ]),
    ).toEqual([
      ['IN_PROGRESS', 1, 'server.submission'],
      ['ABANDONED', 2, 'server.abandon'],
      ['INVALIDATED', 3, 'server.invalidation'],
    ]);
    // A receipt exists only for the first terminal arrival (ABANDONED), never again for INVALIDATED.
    const newReceipts =
      prisma.lms_attempt_receipts.create.mock.calls.slice(receiptsBefore);
    expect(newReceipts.map((c: any[]) => c[0].data.final_status)).toEqual([
      'ABANDONED',
    ]);
    // The explicit deadline outcome (auto-submit vs expire) is BLOCKED on an owner decision (O-71-attempt-finalization): the reconnect above keeps IN_PROGRESS, so this row is not claimed as proven.
    expect(entries).toHaveLength(3);
    expect(prisma.lms_answer_entries.create).toHaveBeenCalledTimes(4); // 3 accepted + the rejected duplicate; the late save never reached storage
  });

  // ROW RECORD 0649 FR-008: limitation. Concurrency is simulated by chaining the $transaction mock serially, so allocation logic, the Serializable option and the allowance are proven, not real race behavior; the used>=allowance guard is an equivalent mutant of allocateAttemptNumber's next>allowance check.
  it('BP-BLUEPRINT-0649-001 FR-008: concurrent allocations ignore a caller-chosen number, never exceed the allowance and replay by intent', async () => {
    const store: any[] = [
      {
        attempt_no: 1,
        id: 'att-1',
        quiz_id: 'quiz-1',
        student_id: 'stud-1',
        intent_id: 'i-0',
      },
    ];
    let chain: Promise<unknown> = Promise.resolve();
    const now = Date.now();
    const prisma: any = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stud-1', organization_id: X }),
      },
      lms_quizzes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'quiz-1',
          organization_id: X,
          class_id: 'cls',
          subject_id: 'subj',
        }),
      },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
      },
      lms_quiz_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'v1',
          policy_version_id: 'p1',
          question_order: [],
        }),
      },
      lms_quiz_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          attempts_allowed: 2,
          duration_seconds: 600,
          opens_at: new Date(now - 3600_000),
          closes_at: new Date(now + 3600_000),
          opens_inclusive: true,
          closes_inclusive: false,
        }),
      },
      lms_quiz_attempts: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve(
              store.find((a) => a.intent_id === where.intent_id) ?? null,
            ),
          ),
        findMany: jest
          .fn()
          .mockImplementation(() =>
            Promise.resolve(store.map((a) => ({ attempt_no: a.attempt_no }))),
          ),
        create: jest.fn().mockImplementation(({ data }: any) => {
          if (store.some((a) => a.attempt_no === data.attempt_no))
            return Promise.reject(
              Object.assign(new Error('dup'), { code: 'P2002' }),
            );
          const row = { id: `att-${data.attempt_no}`, row_version: 1, ...data };
          store.push(row);
          return Promise.resolve(row);
        }),
      },
      lms_attempt_transitions: { create: jest.fn() },
      lms_quiz_audit_events: { create: jest.fn() },
    };
    // A SERIALIZABLE transaction behaves as if transactions ran one after another.
    prisma.$transaction = jest.fn((fn: (tx: any) => Promise<unknown>) => {
      const run = chain.then(() => fn(prisma));
      chain = run.catch(() => undefined);
      return run;
    });
    const svc = new LmsQuizAttemptsService(prisma as PrismaService, {
      creatorAssignmentVersion: jest.fn(),
      learnerRelationshipVersion: jest.fn().mockResolvedValue(3),
    });
    const results = await Promise.allSettled([
      svc.allocate('user', 'quiz-1', {
        intent_id: 'i-a',
        attempt_no: 7,
      } as any),
      svc.allocate('user', 'quiz-1', { intent_id: 'i-b' }),
    ]);
    const won = results.filter(
      (r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled',
    );
    const lost = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(won).toHaveLength(1);
    expect(won[0].value.attempt_no).toBe(2);
    expect(lost[0].reason).toMatchObject({
      code: ErrorCode.ATTEMPT_ALLOWANCE_EXHAUSTED,
    });
    expect(store.map((a) => a.attempt_no)).toEqual([1, 2]);
    expect(store.some((a) => a.attempt_no === 7)).toBe(false);
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'Serializable',
    });
    const created = store[1];
    expect(created).toMatchObject({
      tenant_id: T,
      organization_id: X,
      quiz_version_id: 'v1',
      student_id: 'stud-1',
      learner_relationship_version: 3,
      status: 'AUTHORIZED',
    });
    // Replaying the winner's intent (even with a different caller number) returns the same attempt and allocates nothing.
    const winnerIntent = created.intent_id as string;
    const replay = await svc.allocate('user', 'quiz-1', {
      intent_id: winnerIntent,
      attempt_no: 9,
    } as any);
    expect(replay.id).toBe(won[0].value.id);
    expect(store).toHaveLength(2);
    // A different learner's intent cannot be replayed to read this attempt.
    prisma.students.findFirst.mockResolvedValue({
      id: 'stud-2',
      organization_id: X,
    });
    await expect(
      svc.allocate('user2', 'quiz-1', { intent_id: winnerIntent }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
