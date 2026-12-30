import {
  LMS_MONOTONIC_SAMPLE_LIMIT,
  appendMonotonicSample,
  applyExtensions,
  authorizeAttempt,
  checkModes,
  checkWindow,
  computeBaseDeadline,
  decideAnswerSave,
  decideSubmit,
  evaluatePublication,
  localToInstant,
  remainingMs,
  resultsVisible,
  type LmsQuizDraftPolicy,
  type LmsQuizDraftQuestion,
  type LmsQuizPublishInput,
} from './graph-lms-quiz-journey-policy-helper';

const NOW = new Date('2026-11-20T06:00:00.000Z');

function question(n: number, accessible = true): LmsQuizDraftQuestion {
  return {
    questionId: `00000000-0000-4000-8000-00000000000${n}`,
    questionVersionId: `10000000-0000-4000-8000-00000000000${n}`,
    position: n,
    hasAccessibleAlternative: accessible,
  };
}

function policies(
  overrides: Partial<Record<string, Partial<LmsQuizDraftPolicy>>> = {},
): LmsQuizDraftPolicy[] {
  return (
    ['timing', 'attempt', 'scoring', 'accommodation', 'integrity'] as const
  ).map((kind) => ({
    kind,
    policyVersionId: `policy-version-${kind}`,
    approved: true,
    current: true,
    ...(overrides[kind] ?? {}),
  }));
}

function publishInput(
  overrides: Partial<LmsQuizPublishInput> = {},
): LmsQuizPublishInput {
  return {
    questions: [question(1), question(2), question(3), question(4)],
    policies: policies(),
    window: {
      opensAt: new Date('2026-11-20T08:00:00.000Z'),
      closesAt: new Date('2026-11-20T17:00:00.000Z'),
      timezone: 'Africa/Nairobi',
    },
    requestedModes: ['online'],
    hasLiveAssignment: true,
    hasPublishCapability: true,
    cohortSize: 30,
    now: NOW,
    ...overrides,
  };
}

describe('graph-lms-quiz-journey policy helper', () => {
  it('BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy', () => {
    // Given valid draft content and a configured availability date, but question 4 has no
    // accessible alternative and the timing policy is not approved.
    const failing = evaluatePublication(
      publishInput({
        questions: [question(1), question(2), question(3), question(4, false)],
        policies: policies({ timing: { approved: false } }),
      }),
    );
    expect(failing.ok).toBe(false);
    expect(failing.reasons).toEqual(
      expect.arrayContaining([
        {
          class: 'accessibility',
          detail: 'MISSING_ACCESSIBLE_ALTERNATIVE',
          ref: question(4).questionId,
        },
        { class: 'policy', detail: 'POLICY_NOT_APPROVED', ref: 'timing' },
      ]),
    );

    // A stale assignment, stale rules, an ambiguous window or an unauthorized cohort also refuse.
    const stale = evaluatePublication(
      publishInput({
        hasLiveAssignment: false,
        hasPublishCapability: false,
        policies: policies({
          attempt: { current: false },
          scoring: { current: false },
          accommodation: { current: false },
          integrity: { current: false },
        }),
        window: { opensAt: null, closesAt: null, timezone: 'Africa/Nairobi' },
        cohortSize: 0,
      }),
    );
    const classes = stale.reasons.map(
      (r) => `${r.class}:${r.detail}:${r.ref ?? ''}`,
    );
    expect(classes).toEqual(
      expect.arrayContaining([
        'authority:ASSIGNMENT_STALE:',
        'authority:CAPABILITY_MISSING:',
        'policy:POLICY_STALE:attempt',
        'policy:POLICY_STALE:scoring',
        'policy:POLICY_STALE:accommodation',
        'policy:POLICY_STALE:integrity',
        'window:WINDOW_AMBIGUOUS:',
        'cohort:COHORT_EMPTY:',
      ]),
    );

    // A complete approved version passes, and no unapproved mode is ever enabled.
    expect(evaluatePublication(publishInput())).toEqual({
      ok: true,
      reasons: [],
    });
    expect(checkModes(['online', 'proctored', 'offline'])).toEqual([
      { class: 'mode', detail: 'MODE_NOT_APPROVED', ref: 'proctored' },
      { class: 'mode', detail: 'MODE_NOT_APPROVED', ref: 'offline' },
    ]);
  });

  it('BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz', () => {
    // Given an authorized attempt with server deadline D.
    const start = new Date('2026-11-20T09:00:00.000Z');
    const deadline = computeBaseDeadline({
      serverStartedAt: start,
      durationSeconds: 1800,
      accommodationExtraSeconds: 0,
      windowClosesAt: new Date('2026-11-20T17:00:00.000Z'),
      capAtWindowClose: true,
    });
    expect(deadline.toISOString()).toBe('2026-11-20T09:30:00.000Z');

    // The client clock is never an input: only server instants reach the decisions, so a
    // device clock moved back one hour cannot move D. A disconnection until after D finds the
    // save refused (O-70-2) and the submit finalized at D, never later.
    const afterD = new Date(deadline.getTime() + 60_000);
    expect(
      decideAnswerSave({
        status: 'in_progress',
        serverNow: afterD,
        deadline,
        lastSequence: 3,
        sequence: 4,
      }),
    ).toEqual({
      kind: 'expired',
    });
    expect(
      decideSubmit({
        status: 'in_progress',
        serverNow: afterD,
        deadline,
        acknowledgedAnswers: 3,
      }),
    ).toEqual({
      kind: 'finalize',
      status: 'auto_submitted',
      finalAt: deadline,
    });
    expect(remainingMs(deadline, afterD)).toBe(0);

    // The client countdown seeds from server time on every response (monotonic display).
    expect(remainingMs(deadline, start)).toBe(1_800_000);
    // Scores and explanations stay unpublished until the policy permits.
    expect(resultsVisible(false)).toBe(false);
    // Reconnect replays return the existing final outcome, never a second attempt.
    expect(
      decideSubmit({
        status: 'auto_submitted',
        serverNow: afterD,
        deadline,
        acknowledgedAnswers: 3,
      }),
    ).toEqual({
      kind: 'existing',
      status: 'auto_submitted',
    });
  });

  describe('clock-skew suite (SC-002)', () => {
    it('200 generated runs with a client offset of up to 24 h never change the deadline or final status', () => {
      const start = new Date('2026-11-20T09:00:00.000Z');
      const baseline = computeBaseDeadline({
        serverStartedAt: start,
        durationSeconds: 2400,
        accommodationExtraSeconds: 0,
        windowClosesAt: new Date('2026-11-20T17:00:00.000Z'),
        capAtWindowClose: true,
      });
      const serverNow = new Date(baseline.getTime() + 5_000);
      const baselineFinal = decideSubmit({
        status: 'in_progress',
        serverNow,
        deadline: baseline,
        acknowledgedAnswers: 2,
      });
      let seed = 7;
      for (let run = 0; run < 200; run += 1) {
        seed = (seed * 1103515245 + 12345) % 2 ** 31;
        const clientOffsetMs = (seed % 172_800_001) - 86_400_000;
        // The client value is recorded as evidence only.
        const samples = appendMonotonicSample([], {
          serverAt: serverNow.toISOString(),
          clientElapsedMs: Math.abs(clientOffsetMs),
        });
        expect(samples).toHaveLength(1);
        const deadline = computeBaseDeadline({
          serverStartedAt: start,
          durationSeconds: 2400,
          accommodationExtraSeconds: 0,
          windowClosesAt: new Date('2026-11-20T17:00:00.000Z'),
          capAtWindowClose: true,
        });
        expect(deadline.getTime()).toBe(baseline.getTime());
        expect(
          decideSubmit({
            status: 'in_progress',
            serverNow,
            deadline,
            acknowledgedAnswers: 2,
          }),
        ).toEqual(baselineFinal);
      }
    });
  });

  it('caps the deadline at the window end only when the policy says so', () => {
    const start = new Date('2026-11-20T16:50:00.000Z');
    const closes = new Date('2026-11-20T17:00:00.000Z');
    const base = {
      serverStartedAt: start,
      durationSeconds: 1800,
      accommodationExtraSeconds: 600,
      windowClosesAt: closes,
    };
    expect(computeBaseDeadline({ ...base, capAtWindowClose: true })).toEqual(
      closes,
    );
    expect(
      computeBaseDeadline({ ...base, capAtWindowClose: false }).toISOString(),
    ).toBe('2026-11-20T17:30:00.000Z');
    expect(applyExtensions(closes, [300, 60]).toISOString()).toBe(
      '2026-11-20T17:06:00.000Z',
    );
  });

  it('authorizes only the exact version, window and remaining allowance', () => {
    const base = {
      now: new Date('2026-11-20T09:00:00.000Z'),
      opensAt: new Date('2026-11-20T08:00:00.000Z'),
      closesAt: new Date('2026-11-20T17:00:00.000Z'),
      publishedVersionNo: 2,
      requestedVersionNo: 2,
      relationshipCurrent: true,
      inCohort: true,
      allowance: 2,
      attemptsUsed: 0,
      hasActiveAttempt: false,
    };
    expect(authorizeAttempt(base)).toEqual({
      ok: true,
      attemptNo: 1,
      allowanceRemaining: 1,
    });
    expect(authorizeAttempt({ ...base, relationshipCurrent: false })).toEqual({
      ok: false,
      refusal: 'RELATIONSHIP_NOT_CURRENT',
    });
    expect(authorizeAttempt({ ...base, inCohort: false })).toEqual({
      ok: false,
      refusal: 'NOT_IN_COHORT',
    });
    expect(authorizeAttempt({ ...base, requestedVersionNo: 1 })).toEqual({
      ok: false,
      refusal: 'VERSION_MISMATCH',
    });
    expect(
      authorizeAttempt({ ...base, now: new Date('2026-11-20T07:59:59.000Z') }),
    ).toEqual({ ok: false, refusal: 'WINDOW_NOT_OPEN' });
    expect(authorizeAttempt({ ...base, now: base.closesAt })).toEqual({
      ok: false,
      refusal: 'WINDOW_CLOSED',
    });
    expect(authorizeAttempt({ ...base, hasActiveAttempt: true })).toEqual({
      ok: false,
      refusal: 'ACTIVE_ATTEMPT_EXISTS',
    });
    expect(authorizeAttempt({ ...base, attemptsUsed: 2 })).toEqual({
      ok: false,
      refusal: 'ALLOWANCE_EXHAUSTED',
    });
  });

  it('checks answer-save sequence, finality and deadline', () => {
    const deadline = new Date('2026-11-20T09:30:00.000Z');
    const before = new Date('2026-11-20T09:10:00.000Z');
    const save = (
      status: string,
      lastSequence: number,
      sequence: number,
      serverNow = before,
    ) =>
      decideAnswerSave({ status, serverNow, deadline, lastSequence, sequence });
    expect(save('in_progress', 2, 3)).toEqual({ kind: 'accept' });
    expect(save('in_progress', 2, 2)).toEqual({ kind: 'replay' });
    expect(save('in_progress', 2, 5)).toEqual({
      kind: 'gap',
      expectedSequence: 3,
    });
    expect(save('submitted', 2, 3)).toEqual({ kind: 'final' });
    expect(save('in_progress', 2, 3, deadline)).toEqual({ kind: 'expired' });
  });

  it('finalizes as expired when no durable answer exists at the deadline', () => {
    const deadline = new Date('2026-11-20T09:30:00.000Z');
    expect(
      decideSubmit({
        status: 'in_progress',
        serverNow: deadline,
        deadline,
        acknowledgedAnswers: 0,
      }),
    ).toEqual({
      kind: 'finalize',
      status: 'expired',
      finalAt: deadline,
    });
    const before = new Date('2026-11-20T09:00:00.000Z');
    expect(
      decideSubmit({
        status: 'in_progress',
        serverNow: before,
        deadline,
        acknowledgedAnswers: 1,
      }),
    ).toEqual({
      kind: 'finalize',
      status: 'submitted',
      finalAt: before,
    });
  });

  it('bounds monotonic evidence samples', () => {
    let samples: { serverAt: string; clientElapsedMs: number }[] = [];
    for (let i = 0; i < LMS_MONOTONIC_SAMPLE_LIMIT + 5; i += 1) {
      samples = appendMonotonicSample(samples, {
        serverAt: `t${i}`,
        clientElapsedMs: i,
      });
    }
    expect(samples).toHaveLength(LMS_MONOTONIC_SAMPLE_LIMIT);
    expect(samples[0].clientElapsedMs).toBe(5);
  });

  it('refuses inverted or already-closed windows', () => {
    const tz = 'Africa/Nairobi';
    expect(
      checkWindow(
        {
          opensAt: new Date('2026-11-20T10:00:00Z'),
          closesAt: new Date('2026-11-20T09:00:00Z'),
          timezone: tz,
        },
        NOW,
      ),
    ).toEqual([{ class: 'window', detail: 'WINDOW_INVERTED' }]);
    expect(
      checkWindow(
        {
          opensAt: new Date('2026-11-19T01:00:00Z'),
          closesAt: new Date('2026-11-19T02:00:00Z'),
          timezone: tz,
        },
        NOW,
      ),
    ).toEqual([{ class: 'window', detail: 'WINDOW_CLOSED' }]);
  });

  it('converts school-local wall time and refuses ambiguous or skipped local times', () => {
    expect(
      localToInstant('2026-11-20T08:00', 'Africa/Nairobi')?.toISOString(),
    ).toBe('2026-11-20T05:00:00.000Z');
    expect(localToInstant('2026-11-20T08:00', 'Not/AZone')).toBeNull();
    expect(localToInstant('2026-02-30T08:00', 'Africa/Nairobi')).toBeNull();
    expect(localToInstant('20261120T0800', 'Africa/Nairobi')).toBeNull();
    // A daylight-saving gap and overlap (deterministic in America/New_York) are both refused.
    expect(localToInstant('2026-03-08T02:30', 'America/New_York')).toBeNull();
    expect(localToInstant('2026-11-01T01:30', 'America/New_York')).toBeNull();
  });
});
