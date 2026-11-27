import {
  assessPublicationReadiness,
  verifyQuizAnchor,
} from './graph-lms-quiz-model-policy-helper';

const policy = (over: Record<string, unknown> = {}) =>
  ({
    max_score: '10',
    score_unit: 'points',
    score_precision: 1,
    scoring_policy_ref: 's',
    publication_policy_ref: 'p',
    timing_policy_ref: 't',
    accommodation_policy_ref: 'a',
    attempts_allowed: 1,
    attempt_policy_ref: 'at',
    delivery_policy_ref: 'd',
    integrity_policy_ref: 'i',
    explanation_policy: 'e',
    duration_seconds: 600,
    opens_at: new Date('2026-01-01T00:00:00Z'),
    closes_at: new Date('2026-01-02T00:00:00Z'),
    opens_inclusive: true,
    closes_inclusive: false,
    local_timezone: 'Africa/Nairobi',
    calendar_version: 'c1',
    ...over,
  }) as never;
const question = (over: Record<string, unknown> = {}) => ({
  id: 'q1',
  points: '10',
  zero_points_permitted: false,
  has_text_alternative: true,
  has_key: true,
  ...over,
});

describe('LMS quiz model policy coverage gaps', () => {
  it('refuses a tertiary offering anchor because it cannot be scoped to a leaf school', () => {
    expect(verifyQuizAnchor({ offeringId: 'o1' })).toEqual({
      ok: false,
      code: 'QUIZ_ANCHOR_INVALID',
      reason: 'OFFERING_SCOPE_UNRESOLVED',
    });
  });

  it('refuses a class and subject whose leaf school is unresolved', () => {
    expect(
      verifyQuizAnchor({
        classId: 'c',
        subjectId: 's',
        classOrganizationId: 'o1',
        subjectOrganizationId: null,
      }),
    ).toMatchObject({ ok: false, reason: 'ANCHOR_NOT_IN_SCOPE' });
    expect(
      verifyQuizAnchor({
        classId: 'c',
        subjectId: 's',
        classOrganizationId: 'o1',
        subjectOrganizationId: 'o2',
      }),
    ).toMatchObject({ ok: false, reason: 'CROSS_SCHOOL' });
    expect(
      verifyQuizAnchor({
        classId: 'c',
        subjectId: 's',
        classOrganizationId: 'o1',
        subjectOrganizationId: 'o1',
      }),
    ).toEqual({
      ok: true,
      kind: 'CLASS_SUBJECT',
      organizationId: 'o1',
    });
  });

  it('lists every missing publication input at once', () => {
    const v = assessPublicationReadiness({
      policy: policy({ attempts_allowed: 0, duration_seconds: 0 }),
      questions: [
        question({ points: '0', has_text_alternative: false, has_key: false }),
      ],
      creatorAuthorityCurrent: true,
    });
    expect(v).toMatchObject({ ok: false, code: 'QUIZ_PUBLICATION_REFUSED' });
    expect((v as { missing: string[] }).missing).toEqual(
      expect.arrayContaining([
        'ATTEMPT_ALLOWANCE',
        'DURATION',
        'POINTS_RECONCILED',
        'TEXT_ALTERNATIVE',
        'KEY_REFERENCES',
        'ZERO_POINTS_NOT_PERMITTED',
      ]),
    );
  });

  it('requires at least one question', () => {
    const v = assessPublicationReadiness({
      policy: policy(),
      questions: [],
      creatorAuthorityCurrent: true,
    });
    expect((v as { missing: string[] }).missing).toContain('QUESTIONS');
  });

  it('accepts a complete, reconciled quiz', () => {
    expect(
      assessPublicationReadiness({
        policy: policy(),
        questions: [question()],
        creatorAuthorityCurrent: true,
      }),
    ).toEqual({ ok: true });
  });
});
