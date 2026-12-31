/**
 * BPB-LMS-QUIZ-MODEL acceptance scenarios, one runner per AC of
 * features/feature-71-lms-quiz-model.md (US-71.1..US-71.5). Each runner
 * asserts every sentence of its Gherkin scenario against the real lms-quiz
 * services and helpers on the in-memory world, through the driver it is given
 * (D3 services, D4 controllers behind the real pipes, D5 acceptance).
 *
 * Excluded from coverage and from the build (`*.spec-helper.ts`).
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { HEADERS_METADATA } from '@nestjs/common/constants';
import { Prisma, type lms_quiz_attempts } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { payloadContainsCanary } from '../common/graph-lms-quiz-model-policy-helper';
import { attemptView } from './lms-quiz-attempt.helper';
import {
  abandonAttemptTx,
  invalidateAttemptTx,
  markAttemptConflictedTx,
  transitionAttemptTx,
} from './lms-quiz-attempt-lifecycle.helper';
import { LmsQuizAttemptsController } from './lms-quiz-attempts.controller';
import { LmsQuizKeysController } from './lms-quiz-keys.controller';
import {
  LmsQuizAttemptAllocateDto,
  LmsQuizCreateDto,
  LmsQuizKeyReadQueryDto,
  LmsQuizPolicyBindDto,
  LmsQuizQuestionCreateDto,
} from './dto/lms-quiz-model.dto';
import {
  CLASS_7A,
  OFFERING,
  QuizWorld,
  STUDENT_L,
  SUBJECT_X,
  SUBJECT_Y,
  T,
  USER_EXAMINER,
  USER_LEARNER,
  USER_TEACHER,
  USER_TEACHER_Y,
  X,
  addKeyedQuestion,
  codeOf,
  createDraft,
  detailsOf,
  dtoRejects,
  errorOf,
  policyBody,
  publishQuiz,
  publishedQuiz,
  trueFalse,
  type QuizDriver,
} from './lms-quiz-acceptance.spec-helper';

/** The handler function Nest's @Header() metadata is attached to. */
function handlerOf(proto: object, name: string): object {
  const fn: unknown = Object.getOwnPropertyDescriptor(proto, name)?.value;
  if (typeof fn !== 'function') throw new Error(`${name} is not a handler`);
  return fn;
}

export type DriverFactory = (world: QuizWorld) => QuizDriver;

/** What a learner's allocation answers with. */
type Allocated = Awaited<ReturnType<QuizDriver['allocate']>>;

export const KEY_CANARY = ['CANARY-K', 'EY-7d1e'].join('');
export const RUBRIC_CANARY = 'CANARY-RUBRIC-55';
export const EXPLAIN_CANARY = 'CANARY-EXPLAIN-91';

const NO_STORE = { name: 'Cache-Control', value: 'private, no-store' };
const LEARNER_PATH_FILES = [
  'lms-quiz-attempts.controller.ts',
  'lms-quiz-attempts.service.ts',
  'lms-quiz-attempt.helper.ts',
  'lms-quiz-attempt-write.helper.ts',
  'lms-quiz-attempt-lifecycle.helper.ts',
];

async function inWorld(
  run: (world: QuizWorld) => Promise<void>,
  fakeClock = false,
): Promise<void> {
  const world = new QuizWorld();
  if (fakeClock)
    jest.useFakeTimers({
      now: Date.now(),
      doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
    });
  try {
    await run(world);
  } finally {
    if (fakeClock) jest.useRealTimers();
    world.dispose();
  }
}

// A read returns a COPY, as Prisma does: handing the live table row to a
// transition would let the fake's in-place CAS update move the caller's
// `row_version` too, so the next compare-and-set would compare a stale value.
const storedAttempt = (world: QuizWorld, id: string): lms_quiz_attempts => {
  const row = world.tables.lms_quiz_attempts.find((a) => a.id === id);
  if (!row) throw new Error(`attempt ${id} is not stored`);
  return { ...row } as lms_quiz_attempts;
};

// ------------------------------------------------------------------ 0642
/** US-71.1: Create a quiz with no audience anchor or a cross-school class and subject. */
export function ac0642(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    const base = {
      title: 'Quiz 1',
      assessment_category_version: 'category/v1',
    };
    // Given a teacher with a current staff assignment in school X.
    expect(world.assignments[USER_TEACHER]).toEqual([
      { subjectId: SUBJECT_X, parentClassId: CLASS_7A },
    ]);
    // When: no anchor, then 7A (X) with a subject from Y, then an offering and a class-plus-subject.
    const attempts = [
      { body: {}, reason: 'NO_ANCHOR' },
      {
        body: { class_id: CLASS_7A, subject_id: SUBJECT_Y },
        reason: 'CROSS_SCHOOL',
      },
      {
        body: {
          offering_id: OFFERING,
          class_id: CLASS_7A,
          subject_id: SUBJECT_X,
        },
        reason: 'MULTIPLE_ANCHORS',
      },
    ];
    for (const { body, reason } of attempts) {
      const error = await errorOf(
        drive.create(USER_TEACHER, {
          intent_id: world.nextId(),
          ...base,
          ...body,
        }),
      );
      expect(codeOf(error)).toBe(ErrorCode.QUIZ_ANCHOR_INVALID);
      expect(detailsOf(error).reason).toBe(reason);
    }
    // A teacher of school Y cannot anchor on school X's class and subject either.
    const foreign = await errorOf(
      drive.create(USER_TEACHER_Y, {
        intent_id: world.nextId(),
        ...base,
        class_id: CLASS_7A,
        subject_id: SUBJECT_X,
      }),
    );
    // Feature 71 FR-010: the capability is asked at the anchor's school, where
    // they hold none, so the refusal is the authority one.
    expect(codeOf(foreign)).toBe(ErrorCode.QUIZ_AUTHORITY_DENIED);
    // Then every request is rejected before any quiz row exists and no attempt is allocated.
    expect(world.rows('lms_quizzes')).toHaveLength(0);
    expect(world.rows('lms_quiz_audit_events')).toHaveLength(0);
    expect(world.rows('lms_quiz_attempts')).toHaveLength(0);
    // And a valid single anchor with a versioned category creates a non-published draft.
    expect(
      await dtoRejects(LmsQuizCreateDto, {
        intent_id: world.nextId(),
        title: 'Q',
        class_id: CLASS_7A,
        subject_id: SUBJECT_X,
      }),
    ).toContain('assessment_category_version');
    const quiz = await drive.create(USER_TEACHER, {
      intent_id: world.nextId(),
      ...base,
      class_id: CLASS_7A,
      subject_id: SUBJECT_X,
    });
    expect(quiz).toMatchObject({
      status: 'DRAFT',
      class_id: CLASS_7A,
      subject_id: SUBJECT_X,
      offering_id: null,
      assessment_category_version: 'category/v1',
    });
    expect(world.rows('lms_quizzes')).toEqual([
      expect.objectContaining({
        tenant_id: T,
        organization_id: X,
        status: 'DRAFT',
        creator_principal_id: USER_TEACHER,
        creator_assignment_version: 4,
      }),
    ]);
    expect(world.rows('lms_quiz_versions')).toHaveLength(0);
    // The draft is not published, so a learner still cannot allocate an attempt on it.
    const early = await errorOf(
      drive.allocate(USER_LEARNER, quiz.id, { intent_id: world.nextId() }),
    );
    expect(codeOf(early)).toBe(ErrorCode.QUIZ_NOT_FOUND);
    expect(world.rows('lms_quiz_attempts')).toHaveLength(0);
  });
}

// ------------------------------------------------------------------ 0643
/** US-71.1: Omit scoring, publication, timing or attempt rules from a quiz. */
export function ac0643(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    // Given a draft with questions but no scoring, timing or attempt policy.
    const quizId = await createDraft(world, drive);
    const questionId = await addKeyedQuestion(
      world,
      drive,
      quizId,
      trueFalse('Is Nairobi in Kenya?', '10'),
    );
    // When I request publication, then it is refused listing each missing policy input.
    const refused = await errorOf(publishQuiz(world, quizId));
    expect(codeOf(refused)).toBe(ErrorCode.QUIZ_PUBLICATION_REFUSED);
    expect(detailsOf(refused).missing).toEqual(
      expect.arrayContaining([
        'SCORING_POLICY',
        'PUBLICATION_POLICY',
        'TIMING_POLICY',
        'ATTEMPT_POLICY',
        'SCORE',
        'AVAILABILITY_INTERVAL',
      ]),
    );
    expect(world.rows('lms_quiz_versions')).toHaveLength(0);
    expect(world.rows('lms_quizzes')[0].status).toBe('DRAFT');
    // And a nullable duration, a Boolean flag or an example threshold is not a substitute.
    const full = policyBody(world);
    const { duration_seconds: _omitted, ...noDuration } = full;
    expect(await dtoRejects(LmsQuizPolicyBindDto, noDuration)).toContain(
      'duration_seconds',
    );
    expect(
      await dtoRejects(LmsQuizPolicyBindDto, {
        ...full,
        duration_seconds: null,
      }),
    ).toContain('duration_seconds');
    expect(
      await dtoRejects(LmsQuizPolicyBindDto, {
        ...full,
        timing_policy_ref: true,
      }),
    ).toContain('timing_policy_ref');
    expect(
      await dtoRejects(LmsQuizPolicyBindDto, {
        ...full,
        attempt_policy_ref: false,
      }),
    ).toContain('attempt_policy_ref');
    expect(
      await dtoRejects(LmsQuizPolicyBindDto, {
        ...full,
        attempts_allowed: 'e.g. 3',
      }),
    ).toContain('attempts_allowed');
    expect(
      await dtoRejects(LmsQuizPolicyBindDto, { ...full, max_score: 10 }),
    ).toContain('max_score');
    expect(
      await dtoRejects(LmsQuizPolicyBindDto, {
        ...full,
        proctoring_enabled: true,
      }),
    ).toContain('proctoring_enabled');
    // An ambiguous local interval is refused too.
    const ambiguous = await errorOf(
      drive.bindPolicy(USER_TEACHER, quizId, {
        ...policyBody(world),
        closes_at: full.opens_at,
      }),
    );
    expect(codeOf(ambiguous)).toBe(ErrorCode.QUIZ_PUBLICATION_REFUSED);
    expect(detailsOf(ambiguous).missing).toEqual(['AVAILABILITY_INTERVAL']);
    expect(world.rows('lms_quiz_policy_versions')).toHaveLength(0);
    // And with every policy bound and reconciled totals, stale creator authority still blocks...
    const bound = await drive.bindPolicy(
      USER_TEACHER,
      quizId,
      policyBody(world),
    );
    expect(bound).toMatchObject({ version_no: 1, proctoring_review_ref: null });
    const stale = await errorOf(publishQuiz(world, quizId, false));
    expect(detailsOf(stale).missing).toEqual(['CREATOR_AUTHORITY']);
    // ...and current creator authority with an unambiguous interval can publish.
    const version = await publishQuiz(world, quizId);
    expect(version).toMatchObject({
      version_no: 1,
      policy_version_id: bound.id,
      question_order: [{ question_id: questionId, question_version: 1 }],
    });
    expect(world.rows('lms_quizzes')[0].status).toBe('PUBLISHED');
    // And proctoring is enabled only by a separately reviewed policy reference, never a Boolean or SDK.
    const policyRow = world.rows('lms_quiz_policy_versions')[0];
    expect(policyRow.proctoring_review_ref).toBeNull();
    expect(Object.keys(policyRow).filter((k) => /proctor/.test(k))).toEqual([
      'proctoring_review_ref',
    ]);
    expect(
      await dtoRejects(LmsQuizPolicyBindDto, {
        ...policyBody(world),
        proctoring_review_ref: true,
      }),
    ).toContain('proctoring_review_ref');
    // A creator who lost the current assignment cannot bind another version.
    world.assignments[USER_TEACHER] = [];
    expect(
      codeOf(
        await errorOf(
          drive.bindPolicy(USER_TEACHER, quizId, policyBody(world)),
        ),
      ),
    ).toBe(ErrorCode.QUIZ_AUTHORITY_DENIED);
  });
}

// ------------------------------------------------------------------ 0644
const MC = {
  options: [
    { id: 'a', text: 'Alpha' },
    { id: 'b', text: 'Beta' },
  ],
};
const MATCH = {
  left: [
    { id: 'l1', text: 'Kenya' },
    { id: 'l2', text: 'Ghana' },
  ],
  right: [
    { id: 'r1', text: 'Nairobi' },
    { id: 'r2', text: 'Accra' },
  ],
};

/** US-71.2: Use a matching question with multiple-choice options and fractional totals that exceed the maximum. */
export function ac0644(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    // Given a quiz with maximum 10.00.
    const quizId = await createDraft(world, drive);
    await drive.bindPolicy(
      USER_TEACHER,
      quizId,
      policyBody(world, { max_score: '10.00', score_precision: 2 }),
    );
    const add = (q: Record<string, unknown>) =>
      drive.addQuestion(USER_TEACHER, quizId, {
        intent_id: world.nextId(),
        accessibility: { text_alternative: 'alt' },
        ...q,
      });
    // When a matching question carries multiple-choice options: a typed type-confusion error.
    const confused = await errorOf(
      add({
        question_type: 'MATCHING',
        prompt: 'Match capitals',
        points: '5.5',
        payload: MC,
      }),
    );
    expect(codeOf(confused)).toBe(ErrorCode.QUESTION_SCHEMA_INVALID);
    expect(String(detailsOf(confused).path)).toMatch(/^payload/);
    // And fractional components summing to 10.01: a typed arithmetic error.
    const first = await addKeyedQuestion(world, drive, quizId, {
      question_type: 'MULTIPLE_CHOICE',
      prompt: 'Pick one',
      points: '5.5',
      payload: MC,
      key: { correct_option_ids: ['a'] },
    });
    const over = await errorOf(
      add({
        question_type: 'MULTIPLE_CHOICE',
        prompt: 'Pick again',
        points: '4.51',
        payload: MC,
      }),
    );
    expect(codeOf(over)).toBe(ErrorCode.QUESTION_POINTS_MISMATCH);
    expect(detailsOf(over).path).toBe('points');
    expect(
      await dtoRejects(LmsQuizQuestionCreateDto, {
        intent_id: world.nextId(),
        question_type: 'MULTIPLE_CHOICE',
        prompt: 'P',
        points: 4.51,
        payload: MC,
        accessibility: { text_alternative: 'a' },
      }),
    ).toContain('points');
    // And a missing or conflicting prompt, option, pair or blank is refused.
    const refusals: Array<[Record<string, unknown>, string]> = [
      [
        {
          question_type: 'TRUE_FALSE',
          prompt: '   ',
          points: '1',
          payload: {},
        },
        'prompt',
      ],
      [
        {
          question_type: 'MULTIPLE_CHOICE',
          prompt: 'P',
          points: '1',
          payload: {
            options: [
              { id: 'a', text: 'A' },
              { id: 'b', text: 'a' },
            ],
          },
        },
        'payload.options[1].text',
      ],
      [
        {
          question_type: 'MATCHING',
          prompt: 'P',
          points: '1',
          payload: {
            left: MATCH.left,
            right: [...MATCH.right, { id: 'r3', text: 'Lagos' }],
          },
        },
        'payload',
      ],
      [
        {
          question_type: 'FILL_IN_THE_BLANK',
          prompt: 'P',
          points: '1',
          payload: {
            template: 'Only {{b1}}',
            blanks: [{ id: 'b1' }, { id: 'b2' }],
          },
        },
        'payload.template',
      ],
    ];
    for (const [body, path] of refusals) {
      const error = await errorOf(add(body));
      expect(codeOf(error)).toBe(ErrorCode.QUESTION_SCHEMA_INVALID);
      expect(String(detailsOf(error).path).startsWith(path)).toBe(true);
    }
    // And localized variants must keep the same versioned semantics.
    const drifted = await errorOf(
      add({
        question_type: 'MULTIPLE_CHOICE',
        prompt: 'Pick',
        points: '4.5',
        payload: MC,
        accessibility: {
          text_alternative: 'Pick',
          locales: {
            sw: {
              prompt: 'Chagua',
              payload: {
                options: [
                  { id: 'a', text: 'Alfa' },
                  { id: 'c', text: 'Gamma' },
                ],
              },
            },
          },
        },
      }),
    );
    expect(detailsOf(drifted).reason).toBe('SEMANTICS_DIFFER');
    const second = await add({
      question_type: 'MULTIPLE_CHOICE',
      prompt: 'Pick',
      points: '4.5',
      payload: MC,
      accessibility: {
        text_alternative: 'Pick',
        locales: {
          sw: {
            prompt: 'Chagua',
            payload: {
              options: [
                { id: 'a', text: 'Alfa' },
                { id: 'b', text: 'Beta' },
              ],
            },
          },
        },
      },
    });
    // A conflicting or dangling key reference is refused; a resolving one is accepted.
    for (const [ids, reason] of [
      [['a', 'b'], 'CONFLICTING_KEY'],
      [['z'], 'UNKNOWN_REFERENCE'],
    ] as const) {
      const error = await errorOf(
        drive.writeKey(USER_EXAMINER, quizId, second.id, {
          intent_id: world.nextId(),
          key_payload: { correct_option_ids: ids },
        }),
      );
      expect(codeOf(error)).toBe(ErrorCode.QUESTION_SCHEMA_INVALID);
      expect(detailsOf(error).reason).toBe(reason);
    }
    await expect(
      drive.writeKey(USER_EXAMINER, quizId, second.id, {
        intent_id: world.nextId(),
        key_payload: { correct_option_ids: ['b'] },
      }),
    ).resolves.toEqual({
      question_id: second.id,
      version_no: 1,
      written: true,
    });
    // And exact component totals reconcile (5.5 + 4.5 = 10.00), so the quiz can publish.
    expect(
      world.rows('lms_questions').map((q) => [q.id, String(q.points)]),
    ).toEqual([
      [first, '5.5'],
      [second.id, '4.5'],
    ]);
    await expect(publishQuiz(world, quizId)).resolves.toMatchObject({
      version_no: 1,
    });
  });
}

// ------------------------------------------------------------------ 0645
/** US-71.3: Inspect every learner API, source map, cache and offline package with answer-key canaries. */
export function ac0645(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    const canaries = [KEY_CANARY, RUBRIC_CANARY, EXPLAIN_CANARY];
    // Given a quiz seeded with unique canaries in its keys and rubrics.
    const {
      quizId,
      questionIds: [shortId, essayId],
    } = await publishedQuiz(world, drive, [
      {
        question_type: 'SHORT_ANSWER',
        prompt: 'Capital of Kenya?',
        points: '4',
        payload: { max_length: 100 },
        key: { accepted: [KEY_CANARY] },
        explanation: EXPLAIN_CANARY,
      },
      {
        question_type: 'ESSAY',
        prompt: 'Describe the rift valley',
        points: '6',
        payload: { max_length: 5000 },
        rubric_ref: RUBRIC_CANARY,
      },
    ]);
    // When I scan learner API responses...
    const before = world.calls.length;
    const attempt = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: world.nextId(),
    });
    const saved = await drive.saveAnswer(USER_LEARNER, attempt.id, shortId, {
      intent_id: world.nextId(),
      sequence_no: 1,
      response_type: 'SHORT_ANSWER',
      response: { text: 'Nairobi' },
    });
    const view = await drive.getAttempt(USER_LEARNER, attempt.id);
    // Then zero canary content is found anywhere learner-reachable.
    for (const payload of [attempt, saved, view])
      expect(payloadContainsCanary(payload, canaries)).toBe(false);
    expect(view.questions.map((q) => q.id)).toEqual([shortId, essayId]);
    for (const q of view.questions)
      expect(Object.keys(q).sort()).toEqual([
        'accessibility',
        'id',
        'payload',
        'points',
        'prompt',
        'question_type',
        'version_no',
      ]);
    const learnerTables = new Set(
      world.calls.slice(before).map((c) => c.table),
    );
    expect(learnerTables.has('lms_question_keys')).toBe(false);
    expect(learnerTables.has('lms_question_explanations')).toBe(false);
    // Caches: learner and key responses are private and never stored.
    expect(
      Reflect.getMetadata(
        HEADERS_METADATA,
        handlerOf(LmsQuizAttemptsController.prototype, 'get'),
      ),
    ).toContainEqual(NO_STORE);
    expect(
      Reflect.getMetadata(
        HEADERS_METADATA,
        handlerOf(LmsQuizKeysController.prototype, 'read'),
      ),
    ).toContainEqual(NO_STORE);
    // Source maps / offline packages: no learner-path module can serialize the key partition
    // (release 1 builds no offline package: spec Security, Privacy & Offline).
    for (const file of LEARNER_PATH_FILES) {
      const source = readFileSync(join(__dirname, file), 'utf8');
      expect(source).not.toMatch(/\.\s*lms_question_keys\b/);
      expect(payloadContainsCanary(source, canaries)).toBe(false);
    }
    // And an authorized examiner with a stated purpose reads the exact key, audited.
    await expect(
      drive.readKey(USER_EXAMINER, quizId, shortId, 'MARKING'),
    ).resolves.toMatchObject({
      question_id: shortId,
      key_payload: { accepted: [KEY_CANARY] },
      purpose: 'MARKING',
    });
    await expect(
      drive.readKey(USER_EXAMINER, quizId, essayId, 'MODERATION'),
    ).resolves.toMatchObject({
      rubric_ref: RUBRIC_CANARY,
      purpose: 'MODERATION',
    });
    const reads = () =>
      world
        .rows('lms_quiz_audit_events')
        .filter((a) => a.action === 'quiz.key_read');
    expect(reads()).toEqual([
      expect.objectContaining({
        actor_id: USER_EXAMINER,
        purpose: 'MARKING',
        tenant_id: T,
        organization_id: X,
      }),
      expect.objectContaining({
        actor_id: USER_EXAMINER,
        purpose: 'MODERATION',
      }),
    ]);
    // And a learner, a wrong-capability author, a wrong-purpose actor and a stale examiner are denied.
    expect(
      codeOf(
        await errorOf(drive.readKey(USER_LEARNER, quizId, shortId, 'MARKING')),
      ),
    ).toBe(ErrorCode.KEY_ACCESS_DENIED);
    expect(
      codeOf(
        await errorOf(drive.readKey(USER_TEACHER, quizId, shortId, 'MARKING')),
      ),
    ).toBe(ErrorCode.KEY_ACCESS_DENIED);
    expect(
      await dtoRejects(LmsQuizKeyReadQueryDto, { purpose: 'CURIOSITY' }),
    ).toEqual(['purpose']);
    if (drive.layer === 'controller') {
      expect(
        codeOf(
          await errorOf(
            drive.readKey(USER_EXAMINER, quizId, shortId, 'CURIOSITY'),
          ),
        ),
      ).toBe('HTTP_400');
    }
    delete world.grants[USER_EXAMINER]['lms.quiz.key.read'];
    expect(
      codeOf(
        await errorOf(drive.readKey(USER_EXAMINER, quizId, shortId, 'MARKING')),
      ),
    ).toBe(ErrorCode.KEY_ACCESS_DENIED);
    expect(reads()).toHaveLength(2);
    // And the permitted examiner read placed nothing in any learner payload.
    expect(
      payloadContainsCanary(
        await drive.getAttempt(USER_LEARNER, attempt.id),
        canaries,
      ),
    ).toBe(false);
  });
}

// ------------------------------------------------------------------ 0646
/** US-71.3: Submit a quiz while explanations are unpublished. */
export function ac0646(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    const hidden = [KEY_CANARY, EXPLAIN_CANARY];
    const noResult = (payload: unknown) =>
      expect(JSON.stringify(payload)).not.toMatch(
        /score|result|grade|key_payload/i,
      );
    // Given the published policy does not yet authorize explanation or result disclosure.
    const {
      quizId,
      questionIds: [q1],
    } = await publishedQuiz(
      world,
      drive,
      [
        {
          question_type: 'SHORT_ANSWER',
          prompt: 'Capital of Kenya?',
          points: '10',
          payload: { max_length: 100 },
          key: { accepted: [KEY_CANARY] },
          explanation: EXPLAIN_CANARY,
        },
      ],
      { explanation_policy: 'AFTER_WINDOW_CLOSE' },
    );
    const attempt = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: world.nextId(),
    });
    await drive.saveAnswer(USER_LEARNER, attempt.id, q1, {
      intent_id: world.nextId(),
      sequence_no: 1,
      response_type: 'SHORT_ANSWER',
      response: { text: 'Nairobi' },
    });
    // When the learner submits successfully (the submit route is BPB-LMS-QUIZ-JOURNEY;
    // it records SUBMITTED through this feature's lifecycle primitive).
    const learner = await world.learner();
    const submitted = await world.prisma.$transaction((tx) =>
      transitionAttemptTx(tx, learner, storedAttempt(world, attempt.id), {
        to: 'SUBMITTED',
        source: 'server.submission',
        actorId: USER_LEARNER,
        now: new Date(),
      }),
    );
    // Then the response contains no answer key, explanation or result.
    const response = attemptView(submitted);
    expect(response.status).toBe('SUBMITTED');
    expect(payloadContainsCanary(response, hidden)).toBe(false);
    noResult(response);
    expect(world.rows('lms_attempt_receipts')).toEqual([
      expect.objectContaining({
        attempt_id: attempt.id,
        final_status: 'SUBMITTED',
      }),
    ]);
    // And a later read before the policy opens still returns none of them.
    const early = await drive.getAttempt(USER_LEARNER, attempt.id);
    expect(early.attempt.status).toBe('SUBMITTED');
    expect(payloadContainsCanary(early, hidden)).toBe(false);
    expect(early.questions[0]).not.toHaveProperty('explanation');
    noResult(early);
    // And once the policy authorizes disclosure (window closed) only the authorized projection appears.
    jest.setSystemTime(new Date(Date.now() + 2 * 3600_000));
    const late = await drive.getAttempt(USER_LEARNER, attempt.id);
    expect(late.questions[0].explanation).toBe(EXPLAIN_CANARY);
    expect(payloadContainsCanary(late, [KEY_CANARY])).toBe(false);
    noResult(late);
  }, true);
}

// ------------------------------------------------------------------ 0647
/** US-71.4: Reorder questions after publishing a quiz version. */
export function ac0647(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    // Given V1 is published with Q1, Q2, Q3 and learner L has an in-progress attempt on V1.
    const {
      quizId,
      questionIds: [q1, q2, q3],
      version: v1,
    } = await publishedQuiz(world, drive, [
      trueFalse('Q1', '3'),
      trueFalse('Q2', '3'),
      trueFalse('Q3', '4'),
    ]);
    const order = (...ids: string[]) =>
      ids.map((id) => ({ question_id: id, question_version: 1 }));
    expect(v1.question_order).toEqual(order(q1, q2, q3));
    const first = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: world.nextId(),
    });
    expect(first.quiz_version_id).toBe(v1.id);
    await drive.saveAnswer(USER_LEARNER, first.id, q2, {
      intent_id: world.nextId(),
      sequence_no: 1,
      response_type: 'TRUE_FALSE',
      response: { value: true },
    });
    expect(storedAttempt(world, first.id).status).toBe('IN_PROGRESS');
    // An incomplete order is not a reorder.
    const partial = await errorOf(
      drive.reorder(USER_TEACHER, quizId, {
        intent_id: world.nextId(),
        question_ids: [q1, q2],
      }),
    );
    expect(detailsOf(partial).reason).toBe('ORDER_NOT_A_PERMUTATION');
    // When a teacher reorders the questions.
    const reordered = await drive.reorder(USER_TEACHER, quizId, {
      intent_id: world.nextId(),
      question_ids: [q3, q1, q2],
    });
    // Then the reorder creates V2...
    expect(reordered).toMatchObject({
      status: 'PUBLISHED',
      version: { version_no: 2, question_order: order(q3, q1, q2) },
    });
    expect(
      world.rows('lms_quiz_versions').find((v) => v.id === v1.id)
        ?.question_order,
    ).toEqual(order(q1, q2, q3));
    // ...and L continues to see Q1, Q2, Q3 on V1 with the saved answer.
    const onV1 = await drive.getAttempt(USER_LEARNER, first.id);
    expect(onV1).toMatchObject({
      version_no: 1,
      attempt: { quiz_version_id: v1.id },
    });
    expect(onV1.questions.map((q) => q.id)).toEqual([q1, q2, q3]);
    expect(onV1.answers).toEqual([
      expect.objectContaining({ question_id: q2, sequence_no: 1 }),
    ]);
    // And new attempts use V2, and no attempt silently sees a different assessment.
    const second = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: world.nextId(),
    });
    expect(second).toMatchObject({
      attempt_no: 2,
      quiz_version_id: reordered.version?.id,
    });
    const onV2 = await drive.getAttempt(USER_LEARNER, second.id);
    expect(onV2.questions.map((q) => q.id)).toEqual([q3, q1, q2]);
    expect(storedAttempt(world, first.id).quiz_version_id).toBe(v1.id);
  });
}

// ------------------------------------------------------------------ 0648
/** US-71.5: Reorder and race answer saves, kill the app and reconnect at the deadline. */
export function ac0648(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    // Given an in-progress attempt with a server deadline D.
    const {
      quizId,
      questionIds: [q1, q2],
    } = await publishedQuiz(
      world,
      drive,
      [trueFalse('Q1', '5'), trueFalse('Q2', '5')],
      {
        attempts_allowed: 2,
        duration_seconds: 600,
      },
    );
    const attempt = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: world.nextId(),
    });
    const deadline = attempt.deadline_at;
    const save = (
      d: QuizDriver,
      qid: string,
      seq: number,
      value: boolean,
      intent = world.nextId(),
    ) =>
      d.saveAnswer(USER_LEARNER, attempt.id, qid, {
        intent_id: intent,
        sequence_no: seq,
        response_type: 'TRUE_FALSE',
        response: { value },
      });
    // When answer saves arrive out of order and concurrently...
    const batch = await Promise.allSettled([
      save(drive, q1, 3, true),
      save(drive, q1, 1, false),
      save(drive, q2, 1, true),
    ]);
    expect(batch.map((r) => r.status)).toEqual([
      'fulfilled',
      'fulfilled',
      'fulfilled',
    ]);
    const retried = world.nextId();
    const [r1, r2] = await Promise.all([
      save(drive, q1, 2, false, retried),
      save(drive, q1, 2, false, retried),
    ]);
    expect(r1).toEqual(r2);
    expect(codeOf(await errorOf(save(drive, q1, 2, true)))).toBe(
      ErrorCode.ATTEMPT_ANSWER_SEQUENCE_CONFLICT,
    );
    // ...the app is killed (client state gone) and the learner reconnects at D on a fresh process.
    jest.setSystemTime(new Date(deadline));
    const fresh = makeDriver(world);
    const view = await fresh.getAttempt(USER_LEARNER, attempt.id);
    // Then durable versioned entries are preserved with their sequence and save state.
    const entries = () =>
      world
        .rows('lms_answer_entries')
        .map((e) => [e.question_id, e.sequence_no, e.state, e.question_version])
        .sort((a, b) =>
          `${String(a[0])}:${String(a[1])}`.localeCompare(
            `${String(b[0])}:${String(b[1])}`,
          ),
        );
    const durable = [
      [q1, 1, 'SAVED', 1],
      [q1, 2, 'SAVED', 1],
      [q1, 3, 'SAVED', 1],
      [q2, 1, 'SAVED', 1],
    ].sort((a, b) => `${a[0]}:${a[1]}`.localeCompare(`${b[0]}:${b[1]}`));
    expect(entries()).toEqual(durable);
    expect(view.deadline_passed).toBe(true);
    expect(view.attempt).toMatchObject({
      deadline_at: deadline,
      started_at: attempt.started_at,
    });
    expect(view.answers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ question_id: q1, sequence_no: 3 }),
        expect.objectContaining({ question_id: q2, sequence_no: 1 }),
      ]),
    );
    // Deadline finalization is deny-by-default until O-71-attempt-finalization names the
    // terminal status: the status is left unchanged and the late save is refused loudly.
    expect(view.attempt.status).toBe('IN_PROGRESS');
    const late = await errorOf(save(fresh, q1, 4, true));
    expect(codeOf(late)).toBe(ErrorCode.ATTEMPT_NOT_ACTIVE);
    expect(detailsOf(late)).toMatchObject({ deadline_passed: true });
    expect(entries()).toEqual(durable);
    // And the final status is explicit with exact learner, quiz, start, deadline and receipt
    // provenance: the server marks the raced attempt conflicted, then records its expiry.
    const learner = await world.learner();
    const tx = <R>(fn: (t: Prisma.TransactionClient) => Promise<R>) =>
      world.prisma.$transaction(fn);
    const conflicted = await tx((t) =>
      markAttemptConflictedTx(
        t,
        learner,
        storedAttempt(world, attempt.id),
        new Date(),
      ),
    );
    expect(entries()).toEqual(durable);
    expect(
      (await fresh.getAttempt(USER_LEARNER, attempt.id)).answers,
    ).toHaveLength(2);
    const expired = await tx((t) =>
      transitionAttemptTx(t, learner, conflicted, {
        to: 'EXPIRED',
        source: 'server.deadline',
        actorId: USER_LEARNER,
        now: new Date(),
      }),
    );
    expect(expired.status).toBe('EXPIRED');
    const stored = storedAttempt(world, attempt.id);
    expect(world.rows('lms_attempt_receipts')).toEqual([
      expect.objectContaining({
        tenant_id: T,
        organization_id: X,
        attempt_id: attempt.id,
        final_status: 'EXPIRED',
        source: 'server.deadline',
        student_id: STUDENT_L,
        quiz_version_id: stored.quiz_version_id,
        learner_relationship_version: 3,
        started_at: stored.started_at,
        deadline_at: stored.deadline_at,
        monotonic_start_ms: stored.monotonic_start_ms,
        transition_version_no: 4,
        local_timezone: 'Africa/Nairobi',
        calendar_version: 'gregorian/2026',
      }),
    ]);
    const transitions = (id: string) =>
      world
        .rows('lms_attempt_transitions')
        .filter((t) => t.attempt_id === id)
        .map((t) => [t.version_no, t.from_status, t.to_status, t.source]);
    expect(transitions(attempt.id)).toEqual([
      [1, null, 'AUTHORIZED', 'server.allocation'],
      [2, 'AUTHORIZED', 'IN_PROGRESS', 'server.first_save'],
      [3, 'IN_PROGRESS', 'CONFLICTED', 'server.conflict'],
      [4, 'CONFLICTED', 'EXPIRED', 'server.deadline'],
    ]);
    // And grading or result publication cannot overwrite attempt state.
    const graded = await errorOf(
      tx((t) =>
        transitionAttemptTx(t, learner, expired, {
          to: 'INVALIDATED',
          source: 'grading.result' as never,
          actorId: USER_TEACHER,
          now: new Date(),
        }),
      ),
    );
    expect(detailsOf(graded).reason).toBe('SOURCE_NOT_A_LIFECYCLE_ACTOR');
    expect(storedAttempt(world, attempt.id).status).toBe('EXPIRED');
    // And the lifecycle also reaches authorized, abandoned and invalidated as versioned transitions.
    const second = await fresh.allocate(USER_LEARNER, quizId, {
      intent_id: world.nextId(),
    });
    const abandoned = await tx((t) =>
      abandonAttemptTx(
        t,
        learner,
        storedAttempt(world, second.id),
        USER_TEACHER,
        new Date(),
      ),
    );
    await tx((t) =>
      invalidateAttemptTx(t, learner, abandoned, USER_TEACHER, new Date()),
    );
    expect(transitions(second.id)).toEqual([
      [1, null, 'AUTHORIZED', 'server.allocation'],
      [2, 'AUTHORIZED', 'ABANDONED', 'server.abandon'],
      [3, 'ABANDONED', 'INVALIDATED', 'server.invalidation'],
    ]);
    expect(
      world
        .rows('lms_attempt_receipts')
        .filter((r) => r.attempt_id === second.id)
        .map((r) => r.final_status),
    ).toEqual(['ABANDONED']);
    // Versioned answers stay recoverable after every transition.
    expect(entries()).toEqual(durable);
  }, true);
}

// ------------------------------------------------------------------ 0649
/** US-71.5: Race attempt creation using a caller-selected attempt number. */
export function ac0649(makeDriver: DriverFactory): Promise<void> {
  return inWorld(async (world) => {
    const drive = makeDriver(world);
    // Given the allowance is 2 and the learner has used 1.
    const { quizId } = await publishedQuiz(
      world,
      drive,
      [trueFalse('Q1', '10')],
      { attempts_allowed: 2 },
    );
    await expect(
      drive.allocate(USER_LEARNER, quizId, { intent_id: world.nextId() }),
    ).resolves.toMatchObject({ attempt_no: 1 });
    // When two concurrent requests create an attempt, one with a caller-chosen number 7.
    expect(
      await dtoRejects(LmsQuizAttemptAllocateDto, {
        intent_id: world.nextId(),
        attempt_no: 7,
      }),
    ).toEqual([]);
    const race = await Promise.allSettled([
      drive.allocate(USER_LEARNER, quizId, {
        intent_id: world.nextId(),
        attempt_no: 7,
      }),
      drive.allocate(USER_LEARNER, quizId, { intent_id: world.nextId() }),
    ]);
    // Then exactly one new scoped identity (attempt 2) exists and the allowance holds.
    const won = race.filter(
      (r): r is PromiseFulfilledResult<Allocated> => r.status === 'fulfilled',
    );
    const lost = race.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(won).toHaveLength(1);
    expect(won[0].value).toMatchObject({ attempt_no: 2 });
    expect(lost.map((r) => codeOf(r.reason))).toEqual([
      ErrorCode.ATTEMPT_ALLOWANCE_EXHAUSTED,
    ]);
    const rows = world.rows('lms_quiz_attempts');
    expect(rows.map((a) => a.attempt_no).sort()).toEqual([1, 2]);
    for (const row of rows)
      expect(row).toMatchObject({
        tenant_id: T,
        organization_id: X,
        student_id: STUDENT_L,
      });
    // And the caller-chosen number is ignored...
    expect(rows.some((a) => a.attempt_no === 7)).toBe(false);
    // ...and a replay of the same idempotency key returns the same attempt.
    const winner = rows.find((a) => a.attempt_no === 2);
    if (!winner) throw new Error('attempt 2 was not allocated');
    await expect(
      drive.allocate(USER_LEARNER, quizId, {
        intent_id: winner.intent_id,
        attempt_no: 9,
      }),
    ).resolves.toMatchObject({ id: won[0].value.id, attempt_no: 2 });
    expect(world.rows('lms_quiz_attempts')).toHaveLength(2);
  });
}
