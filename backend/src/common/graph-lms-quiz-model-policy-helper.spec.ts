import {
  allocateAttemptNumber,
  assessPublicationReadiness,
  attemptAcceptsSaves,
  attemptDeadline,
  attemptTransitionAllowed,
  bindQuestionOrder,
  explanationDisclosed,
  payloadContainsCanary,
  projectLearnerQuestion,
  verifyQuizAnchor,
  withinAvailability,
  type PolicyFacts,
  type ReadinessQuestion,
} from './graph-lms-quiz-model-policy-helper';
import { validateQuestionPayload } from '../assessments/lms-quiz-question-schema.helper';
import { validateKeyPayload } from '../assessments/lms-quiz-key-answer-schema.helper';

const SCHOOL_X = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_Y = '00000000-0000-4000-8000-0000000000b2';

function policy(overrides: Partial<PolicyFacts> = {}): PolicyFacts {
  return {
    max_score: '10',
    score_unit: 'points',
    score_precision: 2,
    scoring_policy_ref: 'scoring/v1',
    publication_policy_ref: 'publication/v1',
    timing_policy_ref: 'timing/v1',
    accommodation_policy_ref: 'a0000000-0000-4000-8000-0000000acc01',
    attempts_allowed: 2,
    attempt_policy_ref: 'attempts/v1',
    delivery_policy_ref: 'delivery/v1',
    integrity_policy_ref: 'integrity/v1',
    explanation_policy: 'NEVER',
    duration_seconds: 1800,
    opens_at: new Date('2026-11-01T08:00:00Z'),
    closes_at: new Date('2026-11-01T10:00:00Z'),
    opens_inclusive: true,
    closes_inclusive: false,
    local_timezone: 'Africa/Nairobi',
    calendar_version: 'cal/2026',
    ...overrides,
  };
}

function question(
  id: string,
  points: string,
  overrides: Partial<ReadinessQuestion> = {},
): ReadinessQuestion {
  return {
    id,
    points,
    zero_points_permitted: false,
    has_text_alternative: true,
    has_key: true,
    ...overrides,
  };
}

describe('graph-lms-quiz-model policy helper', () => {
  it('BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject', () => {
    expect(verifyQuizAnchor({})).toEqual({
      ok: false,
      code: 'QUIZ_ANCHOR_INVALID',
      reason: 'NO_ANCHOR',
    });
    expect(
      verifyQuizAnchor({
        classId: 'c',
        subjectId: 's',
        classOrganizationId: SCHOOL_X,
        subjectOrganizationId: SCHOOL_Y,
      }),
    ).toEqual({
      ok: false,
      code: 'QUIZ_ANCHOR_INVALID',
      reason: 'CROSS_SCHOOL',
    });
    expect(
      verifyQuizAnchor({ offeringId: 'o', classId: 'c', subjectId: 's' }),
    ).toMatchObject({
      ok: false,
      reason: 'MULTIPLE_ANCHORS',
    });
    expect(verifyQuizAnchor({ classId: 'c' })).toMatchObject({
      ok: false,
      reason: 'INCOMPLETE_COMPOSITE',
    });
    expect(
      verifyQuizAnchor({
        classId: 'c',
        subjectId: 's',
        classOrganizationId: SCHOOL_X,
        subjectOrganizationId: SCHOOL_X,
      }),
    ).toEqual({ ok: true, kind: 'CLASS_SUBJECT', organizationId: SCHOOL_X });
  });

  it('BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz', () => {
    const refused = assessPublicationReadiness({
      policy: null,
      questions: [question('q1', '10')],
      creatorAuthorityCurrent: true,
    });
    expect(refused).toMatchObject({
      ok: false,
      code: 'QUIZ_PUBLICATION_REFUSED',
    });
    if (!refused.ok) {
      expect(refused.missing).toEqual(
        expect.arrayContaining([
          'SCORING_POLICY',
          'PUBLICATION_POLICY',
          'TIMING_POLICY',
          'ATTEMPT_POLICY',
        ]),
      );
    }
    const blank = assessPublicationReadiness({
      policy: policy({ timing_policy_ref: '', attempt_policy_ref: '  ' }),
      questions: [question('q1', '10')],
      creatorAuthorityCurrent: false,
    });
    expect(blank).toMatchObject({ ok: false });
    if (!blank.ok)
      expect(blank.missing).toEqual([
        'TIMING_POLICY',
        'ATTEMPT_POLICY',
        'CREATOR_AUTHORITY',
      ]);
    const ambiguous = assessPublicationReadiness({
      policy: policy({ closes_at: new Date('2026-11-01T08:00:00Z') }),
      questions: [question('q1', '10')],
      creatorAuthorityCurrent: true,
    });
    if (!ambiguous.ok)
      expect(ambiguous.missing).toContain('AVAILABILITY_INTERVAL');
    expect(
      assessPublicationReadiness({
        policy: policy(),
        questions: [question('q1', '10')],
        creatorAuthorityCurrent: true,
      }),
    ).toEqual({ ok: true });
  });

  it('BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum', () => {
    const confused = validateQuestionPayload('MATCHING', 'Match', {
      left: [
        { id: 'l1', text: 'a' },
        { id: 'l2', text: 'b' },
      ],
      right: [
        { id: 'r1', text: 'c' },
        { id: 'r2', text: 'd' },
      ],
      options: [{ id: 'o1', text: 'x' }],
    });
    expect(confused).toEqual({
      ok: false,
      code: 'QUESTION_SCHEMA_INVALID',
      path: 'payload.options',
      reason: 'TYPE_CONFUSION',
    });
    const over = assessPublicationReadiness({
      policy: policy({ max_score: '10.00' }),
      questions: [
        question('q1', '5.5'),
        question('q2', '4.25'),
        question('q3', '0.26'),
      ],
      creatorAuthorityCurrent: true,
    });
    expect(over).toMatchObject({ ok: false, missing: ['POINTS_RECONCILED'] });
    expect(
      assessPublicationReadiness({
        policy: policy({ max_score: '1' }),
        questions: [
          question('q1', '0.5'),
          question('q2', '0.25'),
          question('q3', '0.25'),
        ],
        creatorAuthorityCurrent: true,
      }),
    ).toEqual({ ok: true });
    expect(
      validateKeyPayload(
        'MULTIPLE_CHOICE',
        {
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
        },
        { correct_option_ids: ['z'] },
        null,
      ),
    ).toMatchObject({ ok: false, reason: 'UNKNOWN_REFERENCE' });
  });

  it('BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries', () => {
    const canary = 'CANARY-KEY-7f3a';
    const row = {
      id: 'q1',
      question_type: 'MULTIPLE_CHOICE',
      version_no: 1,
      prompt: 'Pick one',
      points: '1',
      payload: { options: [{ id: 'a', text: 'A' }] },
      accessibility: { text_alternative: 'Pick one' },
      key_payload: { correct_option_ids: [canary] },
      rubric_ref: canary,
      correct_answer: canary,
    };
    const view = projectLearnerQuestion(row);
    expect(payloadContainsCanary(view, [canary])).toBe(false);
    expect(payloadContainsCanary(row, [canary])).toBe(true);
  });

  it('BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished', () => {
    const closes = new Date('2026-11-01T10:00:00Z');
    const before = new Date('2026-11-01T09:00:00Z');
    const after = new Date('2026-11-01T11:00:00Z');
    expect(
      explanationDisclosed(
        {
          explanation_policy: 'NEVER',
          closes_at: closes,
          closes_inclusive: false,
          resultReleased: true,
        },
        after,
      ),
    ).toBe(false);
    expect(
      explanationDisclosed(
        {
          explanation_policy: 'AFTER_WINDOW_CLOSE',
          closes_at: closes,
          closes_inclusive: false,
          resultReleased: false,
        },
        before,
      ),
    ).toBe(false);
    expect(
      explanationDisclosed(
        {
          explanation_policy: 'AFTER_WINDOW_CLOSE',
          closes_at: closes,
          closes_inclusive: false,
          resultReleased: false,
        },
        after,
      ),
    ).toBe(true);
    expect(
      explanationDisclosed(
        {
          explanation_policy: 'AFTER_RESULT_RELEASE',
          closes_at: closes,
          closes_inclusive: false,
          resultReleased: false,
        },
        after,
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version', () => {
    const current = [
      { id: 'q1', version_no: 1 },
      { id: 'q2', version_no: 1 },
      { id: 'q3', version_no: 1 },
    ];
    const v1 = bindQuestionOrder(['q1', 'q2', 'q3'], current);
    const v2 = bindQuestionOrder(['q3', 'q1', 'q2'], current);
    expect(v1).toEqual({
      ok: true,
      order: [
        { question_id: 'q1', question_version: 1 },
        { question_id: 'q2', question_version: 1 },
        { question_id: 'q3', question_version: 1 },
      ],
    });
    expect(v2.ok && v2.order.map((o) => o.question_id)).toEqual([
      'q3',
      'q1',
      'q2',
    ]);
    expect(bindQuestionOrder(['q1', 'q1', 'q2'], current)).toMatchObject({
      ok: false,
      reason: 'ORDER_NOT_A_PERMUTATION',
    });
    expect(bindQuestionOrder(['q1', 'q2', 'q9'], current)).toMatchObject({
      ok: false,
      reason: 'ORDER_UNKNOWN_QUESTION',
    });
  });

  it('BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline', () => {
    const start = new Date('2026-11-01T08:00:00Z');
    const deadline = attemptDeadline(
      start,
      1800,
      new Date('2026-11-01T10:00:00Z'),
    );
    expect(deadline.toISOString()).toBe('2026-11-01T08:30:00.000Z');
    expect(
      attemptAcceptsSaves(
        'IN_PROGRESS',
        deadline,
        new Date('2026-11-01T08:29:59Z'),
      ),
    ).toBe(true);
    expect(attemptAcceptsSaves('IN_PROGRESS', deadline, deadline)).toBe(false);
    expect(attemptTransitionAllowed('IN_PROGRESS', 'AUTO_SUBMITTED')).toBe(
      true,
    );
    expect(attemptTransitionAllowed('IN_PROGRESS', 'CONFLICTED')).toBe(true);
    expect(attemptTransitionAllowed('CONFLICTED', 'SUBMITTED')).toBe(true);
    expect(attemptTransitionAllowed('SUBMITTED', 'IN_PROGRESS')).toBe(false);
    expect(attemptTransitionAllowed('AUTHORIZED', 'ABANDONED')).toBe(true);
    expect(attemptTransitionAllowed('EXPIRED', 'INVALIDATED')).toBe(true);
  });

  it('BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number', () => {
    expect(allocateAttemptNumber([1], 2)).toEqual({ ok: true, attemptNo: 2 });
    expect(allocateAttemptNumber([1, 2], 2)).toEqual({
      ok: false,
      code: 'ATTEMPT_ALLOWANCE_EXHAUSTED',
    });
    expect(allocateAttemptNumber([], 1)).toEqual({ ok: true, attemptNo: 1 });
    const p = policy();
    expect(withinAvailability(p, p.opens_at)).toBe(true);
    expect(withinAvailability(p, p.closes_at)).toBe(false);
  });
});
