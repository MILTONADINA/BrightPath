/**
 * BPB-LMS-QUIZ-MODEL D5 acceptance (features/feature-71-lms-quiz-model.md,
 * Test Coverage Map, PRODUCT-D5 rows). Each case first re-checks the D2 pure
 * verdict the scenario rests on, then runs the full scenario end to end over
 * the real lms-quiz services and helpers on the in-memory Prisma world,
 * asserting every sentence of the cited Gherkin.
 */
import {
  allocateAttemptNumber,
  assessPublicationReadiness,
  attemptDeadline,
  attemptTransitionAllowed,
  bindQuestionOrder,
  explanationDisclosed,
  payloadContainsCanary,
  projectLearnerQuestion,
  verifyQuizAnchor,
} from './graph-lms-quiz-model-policy-helper';
import {
  sumExactDecimals,
  parseExactDecimal,
} from '../assessments/lms-quiz-exact-decimal.helper';
import { validateQuestionPayload } from '../assessments/lms-quiz-question-schema.helper';
import { deadlineFinalStatus } from '../assessments/lms-quiz-attempt-lifecycle.helper';
import { serviceDriver } from '../assessments/lms-quiz-acceptance.spec-helper';
import {
  KEY_CANARY,
  ac0642,
  ac0643,
  ac0644,
  ac0645,
  ac0646,
  ac0647,
  ac0648,
  ac0649,
} from '../assessments/lms-quiz-acceptance-scenarios.spec-helper';

const SCHOOL_X = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_Y = '00000000-0000-4000-8000-0000000000b2';

describe('graph-lms-quiz-model acceptance', () => {
  it('BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject', async () => {
    expect(verifyQuizAnchor({})).toMatchObject({
      ok: false,
      reason: 'NO_ANCHOR',
    });
    expect(
      verifyQuizAnchor({
        classId: 'c',
        subjectId: 's',
        classOrganizationId: SCHOOL_X,
        subjectOrganizationId: SCHOOL_Y,
      }),
    ).toMatchObject({ ok: false, reason: 'CROSS_SCHOOL' });
    await ac0642(serviceDriver);
  });

  it('BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz', async () => {
    const verdict = assessPublicationReadiness({
      policy: null,
      creatorAuthorityCurrent: true,
      questions: [
        {
          id: 'q',
          points: '10',
          zero_points_permitted: false,
          has_text_alternative: true,
          has_key: true,
        },
      ],
    });
    expect(verdict).toMatchObject({
      ok: false,
      missing: expect.arrayContaining([
        'SCORING_POLICY',
        'TIMING_POLICY',
        'ATTEMPT_POLICY',
      ]),
    });
    await ac0643(serviceDriver);
  });

  it('BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum', async () => {
    expect(
      validateQuestionPayload('MATCHING', 'Q', {
        options: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ],
      }),
    ).toMatchObject({ ok: false });
    expect(sumExactDecimals(['5.5', '4.51'])).not.toBe(
      parseExactDecimal('10.00'),
    );
    expect(sumExactDecimals(['5.5', '4.5'])).toBe(parseExactDecimal('10.00'));
    await ac0644(serviceDriver);
  });

  it('BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries', async () => {
    const view = projectLearnerQuestion({
      id: 'q',
      prompt: 'P',
      key_payload: { accepted: [KEY_CANARY] },
      rubric_ref: 'r',
    });
    expect(payloadContainsCanary(view, [KEY_CANARY])).toBe(false);
    await ac0645(serviceDriver);
  });

  it('BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished', async () => {
    const closes = new Date('2026-11-01T10:00:00Z');
    const facts = {
      explanation_policy: 'AFTER_WINDOW_CLOSE',
      closes_at: closes,
      closes_inclusive: false,
      resultReleased: false,
    };
    expect(explanationDisclosed(facts, new Date('2026-11-01T09:59:59Z'))).toBe(
      false,
    );
    expect(explanationDisclosed(facts, closes)).toBe(true);
    await ac0646(serviceDriver);
  });

  it('BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version', async () => {
    const current = [
      { id: 'q1', version_no: 1 },
      { id: 'q2', version_no: 1 },
      { id: 'q3', version_no: 1 },
    ];
    expect(bindQuestionOrder(['q3', 'q1', 'q2'], current)).toMatchObject({
      ok: true,
    });
    expect(bindQuestionOrder(['q1', 'q2'], current)).toMatchObject({
      ok: false,
      reason: 'ORDER_NOT_A_PERMUTATION',
    });
    await ac0647(serviceDriver);
  });

  it('BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline', async () => {
    const start = new Date('2026-11-01T08:00:00Z');
    expect(
      attemptDeadline(start, 600, new Date('2026-11-01T10:00:00Z')),
    ).toEqual(new Date('2026-11-01T08:10:00Z'));
    expect(attemptTransitionAllowed('IN_PROGRESS', 'CONFLICTED')).toBe(true);
    expect(attemptTransitionAllowed('SUBMITTED', 'IN_PROGRESS')).toBe(false);
    expect(
      deadlineFinalStatus({ attempt_policy_ref: 'attempts/v1' }),
    ).toBeNull();
    await ac0648(serviceDriver);
  });

  it('BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number', async () => {
    expect(allocateAttemptNumber([1], 2)).toEqual({ ok: true, attemptNo: 2 });
    expect(allocateAttemptNumber([1, 2], 2)).toEqual({
      ok: false,
      code: 'ATTEMPT_ALLOWANCE_EXHAUSTED',
    });
    await ac0649(serviceDriver);
  });
});
