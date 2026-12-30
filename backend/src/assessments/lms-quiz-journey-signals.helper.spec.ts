import { Logger } from '@nestjs/common';
import { LmsQuizJourneyAnswerService } from './lms-quiz-journey-answer.service';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import {
  LMS_QUIZ_SIGNAL_MESSAGE,
  signalAnswerSaveGap,
  signalAuthorizationDenied,
  signalClockOffset,
  signalDeadlineConflict,
  signalIndeterminateAge,
  signalPublicationRefused,
} from './lms-quiz-journey-signals.helper';
import {
  ATTEMPT,
  INTENT,
  LEARNER,
  LEARNER_USER,
  PUBLICATION,
  Q1,
  QUIZ,
  SCHOOL,
  SCOPE,
  TEACHER,
  TENANT,
  approvedDraft,
  attemptRow,
  mockPrisma,
  ports,
  publicationRow,
} from './lms-quiz-journey.spec-helper';

/**
 * SC-006 and spec "Observability & Operations": every named signal is emitted at its site, and
 * no emitted signal carries an answer, a learner name, question content or a non-opaque id.
 */

const ANSWER_TEXT = 'Chlorophyll absorbs light energy';
const LEARNER_NAME = 'Amina Wanjiru Otieno';
const QUESTION_TEXT = 'Explain photosynthesis';
const ALLOWED_KEYS = new Set([
  'message',
  'signal',
  'attempt_id',
  'publication_id',
  'acknowledged_sequence',
  'gap',
  'reason',
  'age_seconds',
  'phase',
  'offset_ms',
  'source',
  'operation',
  'refused_accessibility',
  'refused_policy',
  'refused_window',
  'refused_authority',
  'refused_cohort',
  'refused_mode',
  'refused_other',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let lines: string[];
let spy: jest.SpyInstance;

beforeEach(() => {
  lines = [];
  spy = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation((message: unknown) => {
      lines.push(String(message));
    });
  jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation((message: unknown) => {
      lines.push(String(message));
    });
});

afterEach(() => jest.restoreAllMocks());

function emitted(): Array<Record<string, unknown>> {
  return lines
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((entry) => entry.message === LMS_QUIZ_SIGNAL_MESSAGE);
}

function named(signal: string): Array<Record<string, unknown>> {
  return emitted().filter((entry) => entry.signal === signal);
}

/** Every line is redacted: no protected text, only allowlisted keys, ids are UUIDs only. */
function assertRedacted(): void {
  for (const line of lines) {
    for (const forbidden of [
      ANSWER_TEXT,
      LEARNER_NAME,
      QUESTION_TEXT,
      'Amina',
      'Otieno',
      'Chlorophyll',
      TENANT,
    ]) {
      expect(line).not.toContain(forbidden);
    }
  }
  for (const entry of emitted()) {
    for (const [key, value] of Object.entries(entry)) {
      expect(ALLOWED_KEYS.has(key)).toBe(true);
      if (key.endsWith('_id'))
        expect(value === 'invalid' || UUID.test(String(value))).toBe(true);
      expect(['string', 'number']).toContain(typeof value);
    }
  }
}

function attemptFixture(attempt = attemptRow()) {
  const { tx, prisma } = mockPrisma();
  const p = ports();
  let current: Record<string, unknown> = { ...attempt };
  tx.lms_attempt_timing.findFirst.mockImplementation(() =>
    Promise.resolve({
      ...current,
      submit_intent_id: current.submit_intent_id ?? null,
    }),
  );
  tx.lms_attempt_timing.updateMany.mockImplementation(({ data }) => {
    const {
      row_version: _rv,
      updated_at: _u,
      ...rest
    } = data as Record<string, unknown>;
    current = {
      ...current,
      ...rest,
      row_version: (current.row_version as number) + 1,
    };
    return Promise.resolve({ count: 1 });
  });
  tx.lms_quiz_publications.findFirst.mockResolvedValue({
    ...publicationRow(),
    title: QUESTION_TEXT,
  });
  tx.students.findFirst.mockResolvedValue({
    id: LEARNER,
    first_name: 'Amina',
    last_name: 'Otieno',
    full_name: LEARNER_NAME,
  });
  tx.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
  tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
  tx.lms_attempt_reconciliations.findFirst.mockResolvedValue(null);
  tx.lms_attempt_reconciliations.create.mockResolvedValue({});
  tx.lms_attempt_extensions.findFirst.mockResolvedValue(null);
  tx.lms_attempt_extensions.create.mockResolvedValue({ id: 'ext-1' });
  tx.lms_attempt_authorizations.findFirst.mockResolvedValue(null);
  tx.lms_quiz_cohort_members.findFirst.mockResolvedValue({ id: 'member-1' });
  tx.lms_attempt_timing.count.mockResolvedValue(0);
  return {
    tx,
    p,
    answers: new LmsQuizJourneyAnswerService(prisma, p.answers),
    attempts: new LmsQuizJourneyAttemptService(
      prisma,
      p.accommodations,
      p.grants,
    ),
    staff: new LmsQuizJourneyStaffService(prisma, p.grants),
  };
}

const expiredAttempt = () =>
  attemptRow({ server_deadline_at: new Date(Date.now() - 90_000) });
const answer = (sequence: number, extra: Record<string, unknown> = {}) => ({
  organization_id: SCHOOL,
  sequence,
  response: { text: ANSWER_TEXT, learner: LEARNER_NAME },
  ...extra,
});

describe('BPB-LMS-QUIZ-JOURNEY signals helper (SC-006)', () => {
  it('SC-006: emitters reduce non-UUID ids to invalid, unknown reasons to other and keep only counts', () => {
    signalAnswerSaveGap(ANSWER_TEXT, 3, 7);
    signalDeadlineConflict(LEARNER_NAME, ATTEMPT, 'save_after_deadline');
    signalIndeterminateAge(ATTEMPT, new Date(0), new Date(125_000), 'observed');
    signalClockOffset(10_000, 4_000.6, 'wall_clock');
    signalAuthorizationDenied('lms.attempt.start', LEARNER_NAME);
    signalPublicationRefused([
      {
        class: 'accessibility',
        detail: 'MISSING_ACCESSIBLE_ALTERNATIVE',
        ref: QUESTION_TEXT,
      },
      { class: 'policy', detail: 'POLICY_NOT_APPROVED', ref: 'timing' },
      { class: 'policy', detail: 'POLICY_STALE', ref: 'scoring' },
    ]);
    expect(named('answer_save_gap')[0]).toMatchObject({
      attempt_id: 'invalid',
      acknowledged_sequence: 3,
      gap: 3,
    });
    expect(named('attempt_deadline_conflict')[0]).toMatchObject({
      publication_id: 'invalid',
      attempt_id: ATTEMPT,
    });
    expect(named('quiz_submission_indeterminate_age')[0]).toMatchObject({
      age_seconds: 125,
      phase: 'observed',
    });
    expect(named('attempt_clock_offset')[0]).toEqual({
      message: LMS_QUIZ_SIGNAL_MESSAGE,
      signal: 'attempt_clock_offset',
      offset_ms: 5_999,
      source: 'wall_clock',
    });
    expect(named('lms_quiz_authorization_denied')[0]).toMatchObject({
      operation: 'lms.attempt.start',
      reason: 'other',
    });
    expect(named('quiz_publication_refused')[0]).toEqual({
      message: LMS_QUIZ_SIGNAL_MESSAGE,
      signal: 'quiz_publication_refused',
      refused_accessibility: 1,
      refused_policy: 2,
    });
    assertRedacted();
  });

  it('SC-006: answer_save_gap and the monotonic clock offset are emitted by the answer save', async () => {
    const gap = attemptFixture();
    await gap.answers
      .save(LEARNER_USER, ATTEMPT, Q1, answer(6), SCOPE, TENANT)
      .catch(() => undefined);
    expect(named('answer_save_gap')).toEqual([
      expect.objectContaining({
        attempt_id: ATTEMPT,
        acknowledged_sequence: 3,
        gap: 2,
      }),
    ]);
    const saved = attemptFixture();
    await saved.answers.save(
      LEARNER_USER,
      ATTEMPT,
      Q1,
      answer(4, { client_elapsed_ms: 1_000 }),
      SCOPE,
      TENANT,
    );
    const offset = named('attempt_clock_offset');
    expect(offset).toHaveLength(1);
    expect(offset[0]).toMatchObject({ source: 'monotonic_elapsed' });
    expect(offset[0]).not.toHaveProperty('attempt_id');
    expect(offset[0].offset_ms as number).toBeGreaterThan(500_000);
    assertRedacted();
  });

  it('SC-006: attempt_deadline_conflict is emitted for a late save, a late submit, a late extension and a lost race', async () => {
    await attemptFixture(expiredAttempt())
      .answers.save(LEARNER_USER, ATTEMPT, Q1, answer(4), SCOPE, TENANT)
      .catch(() => undefined);
    const submit = attemptFixture(expiredAttempt());
    await submit.answers.submit(
      LEARNER_USER,
      ATTEMPT,
      {
        organization_id: SCHOOL,
        intent_id: INTENT,
        client_reported_at: new Date(Date.now() - 3_600_000).toISOString(),
      },
      SCOPE,
      TENANT,
    );
    await attemptFixture(expiredAttempt()).staff.extend(
      TEACHER,
      ATTEMPT,
      {
        organization_id: SCHOOL,
        intent_id: INTENT,
        extra_seconds: 60,
        reason: 'Power cut',
      },
      SCOPE,
      TENANT,
    );
    const race = attemptFixture();
    race.tx.lms_attempt_timing.updateMany.mockResolvedValue({ count: 0 });
    await race.answers
      .save(LEARNER_USER, ATTEMPT, Q1, answer(4), SCOPE, TENANT)
      .catch(() => undefined);
    expect(named('attempt_deadline_conflict').map((e) => e.reason)).toEqual([
      'save_after_deadline',
      'submit_after_deadline',
      'extension_after_deadline',
      'concurrent_change',
    ]);
    for (const entry of named('attempt_deadline_conflict')) {
      expect(entry).toMatchObject({
        publication_id: PUBLICATION,
        attempt_id: ATTEMPT,
      });
    }
    expect(named('attempt_clock_offset')).toEqual([
      expect.objectContaining({ source: 'wall_clock' }),
    ]);
    assertRedacted();
  });

  it('SC-006: quiz_submission_indeterminate_age is emitted on the reconnect read and on staff reconcile', async () => {
    const read = attemptFixture(expiredAttempt());
    await read.attempts.get(LEARNER_USER, ATTEMPT, SCHOOL, SCOPE, TENANT);
    await attemptFixture(expiredAttempt()).staff.reconcile(
      TEACHER,
      ATTEMPT,
      { organization_id: SCHOOL, intent_id: INTENT },
      SCOPE,
      TENANT,
    );
    const ages = named('quiz_submission_indeterminate_age');
    expect(ages.map((e) => e.phase)).toEqual(['observed', 'reconciled']);
    for (const age of ages) {
      expect(age.attempt_id).toBe(ATTEMPT);
      expect(age.age_seconds as number).toBeGreaterThanOrEqual(89);
    }
    // An open attempt before its deadline is not indeterminate.
    lines = [];
    await attemptFixture().attempts.get(
      LEARNER_USER,
      ATTEMPT,
      SCHOOL,
      SCOPE,
      TENANT,
    );
    expect(named('quiz_submission_indeterminate_age')).toHaveLength(0);
    assertRedacted();
  });

  it('SC-006: publication refusals are counted by reason class only', async () => {
    const draft = approvedDraft();
    draft.questions[3].hasAccessibleAlternative = false;
    draft.policies[0].approved = false;
    const { tx, prisma } = mockPrisma();
    const p = ports(draft);
    tx.lms_quiz_publications.findFirst.mockResolvedValue(null);
    tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
    tx.student_enrollments.findMany.mockResolvedValue([
      { id: 'enr-1', student_id: LEARNER },
    ]);
    const service = new LmsQuizJourneyPublishService(
      prisma,
      p.drafts,
      p.grants,
    );
    const day = new Date(Date.now() + 2 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    await service
      .publish(
        TEACHER,
        QUIZ,
        {
          organization_id: SCHOOL,
          intent_id: INTENT,
          base_version: 3,
          window_opens_local: `${day}T08:00`,
          window_closes_local: `${day}T17:00`,
          timezone: 'Africa/Nairobi',
          calendar_version_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        },
        SCOPE,
        TENANT,
      )
      .catch(() => undefined);
    const refused = named('quiz_publication_refused');
    expect(refused).toHaveLength(1);
    expect(refused[0]).toMatchObject({
      refused_accessibility: 1,
      refused_policy: 1,
    });
    expect(JSON.stringify(refused[0])).not.toContain('dddddddd');
    assertRedacted();
  });

  it('SC-006: authorization denials are logged without protected identifiers or payloads', async () => {
    const other = attemptFixture();
    other.tx.students.findFirst.mockResolvedValue({
      id: 'other-learner',
      full_name: LEARNER_NAME,
    });
    await other.answers
      .save(LEARNER_USER, ATTEMPT, Q1, answer(4), SCOPE, TENANT)
      .catch(() => undefined);
    const staff = attemptFixture(expiredAttempt());
    staff.p.grants.holds.mockResolvedValue(false);
    await staff.staff
      .reconcile(
        TEACHER,
        ATTEMPT,
        { organization_id: SCHOOL, intent_id: INTENT },
        SCOPE,
        TENANT,
      )
      .catch(() => undefined);
    const stale = attemptFixture();
    stale.tx.class_subjects.findFirst.mockResolvedValue(null);
    await stale.staff
      .extend(
        TEACHER,
        ATTEMPT,
        {
          organization_id: SCHOOL,
          intent_id: INTENT,
          extra_seconds: 60,
          reason: 'Fault',
        },
        SCOPE,
        TENANT,
      )
      .catch(() => undefined);
    const exhausted = attemptFixture();
    // attemptsUsed = 2 (allowance 2), active attempts = 0.
    exhausted.tx.lms_attempt_timing.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(0);
    await exhausted.attempts
      .start(
        LEARNER_USER,
        QUIZ,
        { organization_id: SCHOOL, intent_id: INTENT, version: 1 },
        SCOPE,
        TENANT,
      )
      .catch(() => undefined);
    const denials = named('lms_quiz_authorization_denied');
    expect(denials.map((d) => [d.operation, d.reason])).toEqual([
      ['lms.attempt.answer', 'NOT_ATTEMPT_OWNER'],
      ['lms.quiz.staff', 'CAPABILITY_MISSING'],
      ['lms.quiz.staff', 'ASSIGNMENT_STALE'],
      ['lms.attempt.start', 'ALLOWANCE_EXHAUSTED'],
    ]);
    for (const denial of denials) {
      expect(Object.keys(denial).sort()).toEqual([
        'message',
        'operation',
        'reason',
        'signal',
      ]);
    }
    for (const line of lines) {
      for (const id of [ATTEMPT, LEARNER, LEARNER_USER, TEACHER, QUIZ, SCHOOL])
        expect(line).not.toContain(id);
    }
    expect(spy).toHaveBeenCalled();
    assertRedacted();
  });
});
