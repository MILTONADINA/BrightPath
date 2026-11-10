// BPB-RESEARCH-SUPERVISION FR-011..FR-015 / US-77.6..US-77.8 - examination behaviour.
import {
  evaluateCorrectionResubmission,
  evaluateDefenceDecision,
  evaluateDefenceRecord,
  evaluateExaminerAppointment,
  evaluateReviewState,
  evaluateThesisSubmission,
  minimisedExaminerView,
  type DecisionInput,
  type ExaminerRule,
  type SubmittedVersion,
} from './research-examination.helper';

const A = 'a'.repeat(64);
const B = `${'a'.repeat(63)}b`; // one-character difference from A
const RULE: ExaminerRule = {
  externalExaminerRequired: true,
  vivaRequired: true,
};
const CTX = { studentId: 'student-1', supervisorId: 'staff-7' };
const DUE = Date.parse('2026-12-01T00:00:00Z');
const NOW = Date.parse('2026-12-05T00:00:00Z');

describe('research supervision FR-011 and US-77.6 idempotent thesis submission', () => {
  it('FR-011 replays exact bytes to one version and one receipt after a lost response', () => {
    const first = evaluateThesisSubmission([], {
      contentDigest: A,
      intentId: 'i-1',
    });
    if (!first.ok) throw new Error('setup failed');
    const stored: SubmittedVersion[] = [
      {
        version: first.version,
        contentDigest: A,
        intentId: 'i-1',
        receiptId: first.receiptId,
      },
    ];
    const replay = evaluateThesisSubmission(stored, {
      contentDigest: A,
      intentId: 'i-2',
    });
    expect(replay).toEqual({
      ok: true,
      status: 'replayed',
      version: 1,
      receiptId: first.receiptId,
    });
  });

  it('FR-011 treats a one-byte difference as a distinct version', () => {
    const stored: SubmittedVersion[] = [
      { version: 1, contentDigest: A, intentId: 'i-1', receiptId: 'r-1' },
    ];
    expect(
      evaluateThesisSubmission(stored, { contentDigest: B, intentId: 'i-9' }),
    ).toMatchObject({
      ok: true,
      status: 'created',
      version: 2,
    });
  });

  it('FR-011 refuses a reused intent that carries different bytes', () => {
    const stored: SubmittedVersion[] = [
      { version: 1, contentDigest: A, intentId: 'i-1', receiptId: 'r-1' },
    ];
    expect(
      evaluateThesisSubmission(stored, { contentDigest: B, intentId: 'i-1' }),
    ).toEqual({
      ok: false,
      code: 'IDEMPOTENCY_CONFLICT',
    });
  });
});

describe('research supervision FR-012 and FR-013 examiner appointment and review state', () => {
  it('FR-012 refuses an examiner who is the supervisor, or who is conflicted (declared or undisclosed)', () => {
    const base = {
      examinerId: 'ext-1',
      detectedRelatedPersonIds: [],
      declaredRelatedPersonIds: [],
      external: true,
    };
    expect(
      evaluateExaminerAppointment(
        RULE,
        { ...base, examinerId: 'staff-7' },
        CTX,
      ),
    ).toEqual({
      ok: false,
      code: 'EXAMINER_NOT_ELIGIBLE',
    });
    expect(
      evaluateExaminerAppointment(
        RULE,
        { ...base, declaredRelatedPersonIds: ['student-1'] },
        CTX,
      ),
    ).toMatchObject({
      ok: false,
      code: 'EXAMINER_NOT_ELIGIBLE',
    });
    expect(
      evaluateExaminerAppointment(
        RULE,
        { ...base, detectedRelatedPersonIds: ['staff-7'] },
        CTX,
      ),
    ).toMatchObject({
      ok: false,
      code: 'EXAMINER_NOT_ELIGIBLE',
    });
  });

  it('FR-012 exposes only a minimised examiner reference and the examination purpose', () => {
    expect(minimisedExaminerView('ext-examiner-identity-long')).toEqual({
      examinerRef: 'ext-exam',
      purpose: 'examination',
    });
  });

  it('FR-013 creates no external examiner or viva when the programme does not require them', () => {
    const none: ExaminerRule = {
      externalExaminerRequired: false,
      vivaRequired: false,
    };
    const internal = {
      examinerId: 'int-2',
      detectedRelatedPersonIds: [],
      declaredRelatedPersonIds: [],
      external: false,
    };
    expect(evaluateExaminerAppointment(none, internal, CTX)).toEqual({
      ok: true,
      external: false,
    });
    const externalWithoutRule = { ...internal, external: true };
    expect(
      evaluateExaminerAppointment(none, externalWithoutRule, CTX),
    ).toMatchObject({ ok: false });
    expect(
      evaluateReviewState(
        {
          examinerId: 'int-2',
          external: false,
          dueAt: DUE,
          receiptReceived: true,
          vivaRecorded: false,
        },
        none,
        NOW,
      ),
    ).toEqual({
      state: 'completed',
    });
  });

  it('US-77.6 and FR-013 keep a lost examiner receipt pending with the original identity, never complete', () => {
    const state = evaluateReviewState(
      {
        examinerId: 'ext-1',
        external: true,
        dueAt: DUE,
        receiptReceived: false,
        vivaRecorded: true,
      },
      RULE,
      NOW,
    );
    expect(state).toEqual({
      state: 'pending',
      reason: 'receipt_missing',
      overdue: true,
      examinerId: 'ext-1',
    });
  });

  it('FR-013 keeps an omitted viva pending rather than inventing a completed review', () => {
    expect(
      evaluateReviewState(
        {
          examinerId: 'ext-1',
          external: true,
          dueAt: DUE,
          receiptReceived: true,
          vivaRecorded: false,
        },
        RULE,
        NOW,
      ),
    ).toMatchObject({ state: 'pending', reason: 'viva_missing' });
  });

  it('FR-013 keeps review pending when the programme has not configured the requirement (no default)', () => {
    expect(
      evaluateReviewState(
        {
          examinerId: 'ext-1',
          external: true,
          dueAt: DUE,
          receiptReceived: true,
          vivaRecorded: true,
        },
        null,
        NOW,
      ),
    ).toMatchObject({ state: 'pending', reason: 'rule_not_configured' });
  });
});

describe('research supervision FR-014 and US-77.7 defence record and decision vocabulary', () => {
  const interval = {
    startsAt: '2026-11-20T09:00:00+01:00',
    endsAt: '2026-11-20T11:00:00+01:00',
    timezone: 'Africa/Lagos',
    timezoneRuleVersion: 'tzdb-2026a',
  };

  it('FR-014 records a defence only with the school-local interval, accommodation and vocabulary version', () => {
    expect(
      evaluateDefenceRecord({
        interval,
        accommodation: 'none',
        attendance: 'not_recorded',
        vocabularyVersion: 'v1',
      }),
    ).toEqual({ ok: true });
    expect(
      evaluateDefenceRecord({
        interval: { ...interval, timezone: 'Mars/Olympus' },
        accommodation: 'none',
        attendance: 'attended',
        vocabularyVersion: 'v1',
      }),
    ).toEqual({
      ok: false,
      code: 'DEFENCE_INTERVAL_INVALID',
    });
    expect(
      evaluateDefenceRecord({
        interval,
        accommodation: null,
        attendance: 'attended',
        vocabularyVersion: 'v1',
      }),
    ).toEqual({
      ok: false,
      code: 'ACCOMMODATION_REQUIRED',
    });
    expect(
      evaluateDefenceRecord({
        interval,
        accommodation: 'none',
        attendance: 'attended',
        vocabularyVersion: null,
      }),
    ).toMatchObject({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
    });
  });

  const decision: DecisionInput = {
    label: 'pass with minor corrections',
    vocabulary: {
      version: 'vocab-2026-1',
      labels: ['pass with minor corrections', 'resubmit'],
    },
    issuerIsAppointedExaminer: true,
    issuerAuthorityActive: true,
    attendance: 'attended',
    reasons: ['Method and analysis meet the standard.'],
  };

  it('US-77.7 issues a decision only from the authorised examiner, with reasons and the vocabulary version', () => {
    expect(evaluateDefenceDecision(decision)).toEqual({
      ok: true,
      vocabularyVersion: 'vocab-2026-1',
    });
    expect(
      evaluateDefenceDecision({
        ...decision,
        issuerIsAppointedExaminer: false,
      }),
    ).toEqual({
      ok: false,
      code: 'AUTHORITY_MISSING',
    });
  });

  it('US-77.7 refuses an unapproved decision label and a decision without attendance or reasons', () => {
    expect(evaluateDefenceDecision({ ...decision, label: 'pass' })).toEqual({
      ok: false,
      code: 'DECISION_LABEL_NOT_APPROVED',
    });
    expect(
      evaluateDefenceDecision({ ...decision, attendance: 'absent' }),
    ).toEqual({
      ok: false,
      code: 'OUTCOME_NOT_ISSUED',
    });
    expect(evaluateDefenceDecision({ ...decision, reasons: [' '] })).toEqual({
      ok: false,
      code: 'REASON_REQUIRED',
    });
  });
});

describe('research supervision FR-015 and US-77.8 corrections bind to the examined version', () => {
  it('US-77.8 returns a version conflict for a superseded base and discards no version', () => {
    const verdict = evaluateCorrectionResubmission([], [1, 2, 3], {
      intentId: 'c-1',
      baseVersion: 2,
      authorityActive: true,
    });
    expect(verdict).toEqual({ ok: false, code: 'VERSION_CONFLICT' });
  });

  it('US-77.8 replays the same intent to the same result', () => {
    const cycles = [
      { intentId: 'c-1', examinedVersion: 3, resubmittedVersion: 4 },
    ];
    expect(
      evaluateCorrectionResubmission(cycles, [1, 2, 3], {
        intentId: 'c-1',
        baseVersion: 3,
        authorityActive: true,
      }),
    ).toEqual({ ok: true, status: 'replayed', resubmittedVersion: 4 });
  });

  it('FR-015 refuses wrong correction authority without touching any version', () => {
    expect(
      evaluateCorrectionResubmission([], [1, 2, 3], {
        intentId: 'c-2',
        baseVersion: 3,
        authorityActive: false,
      }),
    ).toEqual({ ok: false, code: 'AUTHORITY_MISSING' });
  });

  it('FR-015 accepts a correction against the exact examined base', () => {
    expect(
      evaluateCorrectionResubmission([], [1, 2, 3], {
        intentId: 'c-3',
        baseVersion: 3,
        authorityActive: true,
      }),
    ).toEqual({ ok: true, status: 'created', resubmittedVersion: 1 });
  });
});
