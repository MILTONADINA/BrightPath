import {
  MAX_PAYROLL_MINUTES,
  MAX_RATINGS,
  MAX_RATING_NUMBER,
  MAX_RATING_TEXT,
  CAPTURE_CHANNELS,
  BUILT_CHANNELS,
  DAY_EVIDENCE_STATUSES,
  STAFF_RECORD_FORBIDDEN_FIELDS,
  WL_CODES,
  WL_SIGNALS,
  WlPolicyError,
  addDays,
  admitCaptureChannel,
  approvedMinutesTotal,
  assertCapabilityConfig,
  assertNoEmploymentEffect,
  assertNoMonitoringFields,
  assertScheduleIsPlanOnly,
  bindNoticeToVersion,
  buildTimesheetDraft,
  classifyDayEvidence,
  classifyReplay,
  computeLedgerBalance,
  currentObservations,
  employeeAssessmentView,
  evaluateCardRead,
  evaluateQrScan,
  findLedgerMismatches,
  formatDays,
  interpretUnavailableReading,
  leaveDivergenceSignal,
  monitoringSignal,
  parseDays,
  planAssessment,
  planEmergencyReconcile,
  planLeaveCancel,
  planLeaveDecision,
  planManualObservation,
  planPayrollTimeInput,
  planScheduleDraft,
  planSchedulePublish,
  planTermChange,
  planTimesheetDecision,
  projectLeaveRequest,
  requestDigest,
  scheduledMinutesOn,
  type AssessmentPlanInput,
  type CapabilityView,
  type DayEvidenceInput,
  type LeaveDecisionInput,
  type ScheduleVersionView,
  type TermChangeRequest,
  type TermVersionView,
} from './graph-work-and-leave-policy-helper';

/** Run `fn` and return the WlPolicyError it throws (fails the test if it does not). */
function capture(fn: () => unknown): WlPolicyError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(WlPolicyError);
    return error as WlPolicyError;
  }
  throw new Error('expected the policy to refuse, but it admitted the input');
}

const term = (
  version: number,
  from: string,
  to: string | null = null,
  extra: Partial<TermVersionView> = {},
): TermVersionView => ({
  id: `term-${version}`,
  version,
  effective_from: from,
  effective_to: to,
  superseded_by_id: null,
  ...extra,
});

const change = (extra: Partial<TermChangeRequest> = {}): TermChangeRequest => ({
  expected_version: 3,
  effective_from: '2026-03-01',
  reason: 'Scheduled review',
  ...extra,
});

const sched = (
  version: number,
  from: string,
  to: string | null,
  status: 'DRAFT' | 'PUBLISHED',
  shifts: ScheduleVersionView['shifts'] = [],
): ScheduleVersionView => ({
  id: `sched-${version}`,
  version,
  effective_from: from,
  effective_to: to,
  status,
  shifts,
});

const MONDAY_SHIFT = { weekday: 1, starts_at: '08:00', ends_at: '16:30' };

const cap = (
  channel: CapabilityView['channel'],
  enabled: boolean,
  impact: string | null = null,
  alternative: string | null = null,
): CapabilityView => ({
  channel,
  enabled,
  impact_assessment_id: impact,
  accessible_alternative_id: alternative,
});

const obs = (
  id: string,
  state: 'ACCEPTED' | 'DISPUTED' | 'GAP',
  corrects_id: string | null = null,
) => ({ id, state, source: 'MANUAL' as const, corrects_id });

const dayInput = (extra: Partial<DayEvidenceInput> = {}): DayEvidenceInput => ({
  date: '2026-03-02',
  scheduled: true,
  observations: [],
  leave: null,
  approved_entry: null,
  payroll_input: false,
  ...extra,
});

const decisionInput = (
  extra: Partial<LeaveDecisionInput> = {},
): LeaveDecisionInput => ({
  decision: 'APPROVED',
  requested_days: '1.00',
  balance_days: '1.00',
  half_days_allowed: false,
  reason: 'Approved',
  requester_user_id: 'u-requester',
  decider_user_id: 'u-decider',
  cutoff_passed: false,
  ...extra,
});

const assessmentInput = (
  extra: Partial<AssessmentPlanInput> = {},
): AssessmentPlanInput => ({
  subject: {
    staff_id: 's-subject',
    user_id: 'u-subject',
    organization_id: 'o1',
  },
  assessor: { user_id: 'u-assessor', organization_ids: ['o1'] },
  purpose: 'PERFORMANCE_REVIEW',
  criteria: {
    id: 'crit-2',
    version: 2,
    current_version: 2,
    permitted_sources: ['ABSENCE_RECORD', 'OBSERVATION_NOTES'],
    codes: ['C1'],
  },
  sources: [],
  ratings: { C1: 4 },
  reasons: 'Lesson observations against the published criteria',
  expected_version: 0,
  current_version: 0,
  corrects_version: null,
  declared_conflict: false,
  ...extra,
});

describe('graph-work-and-leave policy', () => {
  it('BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base', () => {
    const history = [
      term(1, '2025-01-01', '2025-06-30'),
      term(2, '2025-07-01', '2025-12-31'),
      term(3, '2026-01-01'),
    ];
    // Administrator A commits version 4 on top of version 3.
    const first = planTermChange(history, change());
    expect(first).toMatchObject({
      version: 4,
      prior_version_id: 'term-3',
      corrects_version_id: null,
      supersede: null,
      effective_from: '2026-03-01',
      close_prior: { id: 'term-3', effective_to: '2026-02-28' },
    });

    // Administrator B still holds a pending edit based on version 3.
    const afterA = [
      history[0],
      history[1],
      term(3, '2026-01-01', '2026-02-28'),
      term(4, '2026-03-01'),
    ];
    const stale = capture(() =>
      planTermChange(afterA, change({ effective_from: '2026-04-01' })),
    );
    expect(stale).toMatchObject({
      code: WL_CODES.TERMS_STALE_BASE,
      status: 409,
      details: {
        expected_version: 3,
        current_version: 4,
        current_term_version_id: 'term-4',
      },
    });

    // Prior terms persist: the only thing a change may touch on a prior
    // version is the end date that closes it.
    expect(Object.keys(first.close_prior ?? {}).sort()).toEqual([
      'effective_to',
      'id',
    ]);

    // The employee notice binds to the exact new version, once.
    expect(bindNoticeToVersion(afterA, 4, [], 'NOTICE')).toEqual({
      term_version_id: 'term-4',
      version: 4,
      kind: 'NOTICE',
    });
    expect(
      capture(() => bindNoticeToVersion(afterA, 9, [], 'NOTICE')),
    ).toMatchObject({
      code: WL_CODES.TERMS_NOT_FOUND,
      status: 404,
    });
    expect(
      capture(() => bindNoticeToVersion(afterA, 4, ['NOTICE'], 'NOTICE')),
    ).toMatchObject({ code: WL_CODES.NOTICE_ALREADY_BOUND, status: 409 });
    expect(
      capture(() =>
        bindNoticeToVersion(
          [term(5, '2026-05-01', null, { superseded_by_id: 'term-6' })],
          5,
          [],
          'ACCEPTANCE',
        ),
      ),
    ).toMatchObject({ code: WL_CODES.TERMS_ALREADY_CORRECTED, status: 409 });

    // A correction is a new linked version over the same effective dates.
    const fix = planTermChange(
      afterA,
      change({
        expected_version: 4,
        corrects_version: 4,
        effective_from: undefined,
        reason: 'Wrong location reference',
      }),
    );
    expect(fix).toMatchObject({
      version: 5,
      prior_version_id: 'term-4',
      corrects_version_id: 'term-4',
      supersede: { id: 'term-4' },
      close_prior: null,
      effective_from: '2026-03-01',
      effective_to: null,
    });

    // A change that overlaps the effective range of the head is refused and
    // emits the conflicting-terms signal.
    const overlap = capture(() =>
      planTermChange(
        afterA,
        change({ expected_version: 4, effective_from: '2026-03-01' }),
      ),
    );
    expect(overlap).toMatchObject({
      code: WL_CODES.TERMS_OVERLAP,
      status: 409,
      signal: WL_SIGNALS.CONFLICTING_TERMS,
    });

    // The first version of an employment needs base 0.
    expect(
      planTermChange(
        [],
        change({ expected_version: 0, effective_from: '2026-01-01' }),
      ),
    ).toMatchObject({ version: 1, prior_version_id: null, close_prior: null });
    expect(
      capture(() => planTermChange([], change({ expected_version: 1 }))),
    ).toMatchObject({ code: WL_CODES.TERMS_STALE_BASE, status: 409 });
  });

  it('BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access', () => {
    // No grant: the operation is refused as not admitted, byte-identically.
    const refused = capture(() => admitCaptureChannel('BIOMETRIC', null));
    expect(refused).toMatchObject({ status: 404, code: WL_CODES.DISABLED });
    expect(
      capture(() => admitCaptureChannel('BIOMETRIC', cap('BIOMETRIC', false))),
    ).toMatchObject({
      status: 404,
      code: WL_CODES.DISABLED,
      message: refused.message,
    });

    // Enrolment-shaped input is refused on every ordinary payload.
    for (const key of [
      'biometric_template',
      'fingerprint',
      'face_template',
      'face_embedding',
      'iris_scan',
      'voiceprint',
      'template',
    ]) {
      expect(
        capture(() => assertNoMonitoringFields({ [key]: 'x' })),
      ).toMatchObject({
        code: WL_CODES.MONITORING_FIELD,
        status: 400,
      });
    }
    // Raw templates stay out of the general staff record.
    expect(STAFF_RECORD_FORBIDDEN_FIELDS).toEqual(
      expect.arrayContaining([
        'biometric_template',
        'fingerprint',
        'face_embedding',
      ]),
    );

    // Enabling needs both approvals, and nothing here builds the capture path.
    expect(
      capture(() =>
        assertCapabilityConfig('BIOMETRIC', {
          enabled: true,
          impact_assessment_id: 'IA-7',
          accessible_alternative_id: null,
        }),
      ),
    ).toMatchObject({ code: WL_CODES.APPROVAL_REQUIRED, status: 422 });
    expect(
      capture(() =>
        assertCapabilityConfig('BIOMETRIC', {
          enabled: true,
          impact_assessment_id: 'IA-7',
          accessible_alternative_id: 'ALT-7',
        }),
      ),
    ).toMatchObject({ code: WL_CODES.NOT_BUILT, status: 422 });

    // A failed capture is an observation gap and never misconduct evidence.
    expect(interpretUnavailableReading('BIOMETRIC', 'FAILED')).toEqual({
      state: 'GAP',
      infers_absence: false,
      adverse_outcome: false,
      misconduct_evidence: false,
    });
  });

  it('BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee', () => {
    // Card capture is not built here: a configured capability still admits nothing.
    expect(
      capture(() => admitCaptureChannel('CARD', cap('CARD', true))),
    ).toMatchObject({
      status: 404,
      code: WL_CODES.DISABLED,
    });

    const bindings = [
      { card_ref: 'card-9', staff_id: 'B', state: 'ACTIVE' as const },
      { card_ref: 'card-9', staff_id: 'A', state: 'REVOKED' as const },
    ];
    // The old card is presented as employee A after reassignment to B.
    const asA = evaluateCardRead({
      read: { card_ref: 'card-9', claimed_staff_id: 'A', read_hash: 'r1' },
      bindings,
      seen_read_hashes: [],
    });
    expect(asA).toMatchObject({
      trusted: false,
      state: 'DISPUTED',
      reason: 'REASSIGNED',
      creates_trusted_event: false,
      identity_reviewable: true,
      is_approved_timesheet: false,
      is_payroll_amount: false,
    });
    // The current holder is trusted, and the same read cannot be replayed.
    const asB = evaluateCardRead({
      read: { card_ref: 'card-9', claimed_staff_id: 'B', read_hash: 'r2' },
      bindings,
      seen_read_hashes: [],
    });
    expect(asB).toMatchObject({
      trusted: true,
      reason: 'OK',
      creates_trusted_event: true,
    });
    expect(
      evaluateCardRead({
        read: { card_ref: 'card-9', claimed_staff_id: 'B', read_hash: 'r2' },
        bindings,
        seen_read_hashes: ['r2'],
      }),
    ).toMatchObject({
      trusted: false,
      reason: 'REPLAYED',
      creates_trusted_event: false,
    });

    // A duplicated card (two active holders) clocks nobody.
    const duplicated = [
      { card_ref: 'card-9', staff_id: 'A', state: 'ACTIVE' as const },
      { card_ref: 'card-9', staff_id: 'B', state: 'ACTIVE' as const },
    ];
    for (const staff of ['A', 'B']) {
      expect(
        evaluateCardRead({
          read: {
            card_ref: 'card-9',
            claimed_staff_id: staff,
            read_hash: `d-${staff}`,
          },
          bindings: duplicated,
          seen_read_hashes: [],
        }),
      ).toMatchObject({
        trusted: false,
        reason: 'DUPLICATE_CARD',
        state: 'DISPUTED',
      });
    }
    // Unknown and revoked-only cards are untrusted as well.
    expect(
      evaluateCardRead({
        read: { card_ref: 'card-0', claimed_staff_id: 'A', read_hash: 'u1' },
        bindings,
        seen_read_hashes: [],
      }),
    ).toMatchObject({ trusted: false, reason: 'UNKNOWN_CARD' });
    expect(
      evaluateCardRead({
        read: { card_ref: 'card-1', claimed_staff_id: 'A', read_hash: 'u2' },
        bindings: [{ card_ref: 'card-1', staff_id: 'A', state: 'REVOKED' }],
        seen_read_hashes: [],
      }),
    ).toMatchObject({ trusted: false, reason: 'REVOKED_CARD' });
  });

  it('BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance', () => {
    // Ordinary attendance carries no location and is admitted as such.
    expect(() =>
      assertNoMonitoringFields({
        observed_at: '2026-03-02T07:55:00Z',
        uncertainty_seconds: 60,
      }),
    ).not.toThrow();
    // Location-shaped input is refused, so nothing is requested or stored.
    for (const key of [
      'latitude',
      'longitude',
      'location',
      'gps',
      'geolocation',
      'coordinates',
      'geo',
    ]) {
      expect(
        capture(() => assertNoMonitoringFields({ [key]: 1 })),
      ).toMatchObject({
        code: WL_CODES.MONITORING_FIELD,
        status: 400,
      });
    }
    // Off by default; enabling needs both approvals.
    expect(capture(() => admitCaptureChannel('LOCATION', null))).toMatchObject({
      status: 404,
      code: WL_CODES.DISABLED,
    });
    expect(
      capture(() =>
        assertCapabilityConfig('LOCATION', {
          enabled: true,
          impact_assessment_id: null,
          accessible_alternative_id: null,
        }),
      ),
    ).toMatchObject({ code: WL_CODES.APPROVAL_REQUIRED, status: 422 });
    expect(
      capture(() =>
        assertCapabilityConfig('LOCATION', {
          enabled: true,
          impact_assessment_id: 'IA-1',
          accessible_alternative_id: 'ALT-1',
        }),
      ),
    ).toMatchObject({ code: WL_CODES.NOT_BUILT, status: 422 });
    // Switching a channel off needs no approval ids.
    expect(
      assertCapabilityConfig('LOCATION', {
        enabled: false,
        impact_assessment_id: null,
        accessible_alternative_id: null,
      }),
    ).toEqual({
      enabled: false,
      impact_assessment_id: null,
      accessible_alternative_id: null,
    });
    // A denied or missing reading infers no absence and no adverse outcome.
    for (const outcome of ['DENIED', 'MISSING'] as const) {
      expect(interpretUnavailableReading('LOCATION', outcome)).toEqual({
        state: 'GAP',
        infers_absence: false,
        adverse_outcome: false,
        misconduct_evidence: false,
      });
    }
    // The unauthorized-monitoring signal is zero for ordinary attendance and
    // fires only for an enabled location/biometric channel without approvals.
    expect(monitoringSignal(cap('MANUAL', true))).toBeNull();
    expect(monitoringSignal(cap('LOCATION', false))).toBeNull();
    expect(monitoringSignal(cap('LOCATION', true, 'IA-1', 'ALT-1'))).toBeNull();
    expect(monitoringSignal(cap('LOCATION', true, 'IA-1', null))).toBe(
      WL_SIGNALS.UNRESOLVED_CAPTURE,
    );
  });

  it('BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections', () => {
    const base = {
      entered_by: 'user-hr',
      subject_user_id: 'user-teacher',
      observed_at: '2026-03-02T07:55:00Z',
      now: '2026-03-02T10:00:00Z',
      uncertainty_seconds: 900,
      corrects: null,
    };
    const entry = planManualObservation(base);
    expect(entry).toMatchObject({
      source: 'MANUAL',
      entered_by: 'user-hr',
      uncertainty_seconds: 900,
      state: 'ACCEPTED',
      corrects_id: null,
    });
    expect(entry.observed_at).toEqual(new Date('2026-03-02T07:55:00Z'));

    // Uncertainty is mandatory and bounded; the server clock is authoritative.
    for (const bad of [-1, 1.5, 604801, Number.NaN]) {
      expect(
        capture(() =>
          planManualObservation({ ...base, uncertainty_seconds: bad }),
        ),
      ).toMatchObject({
        code: WL_CODES.UNCERTAINTY_INVALID,
        status: 422,
      });
    }
    expect(
      capture(() =>
        planManualObservation({ ...base, observed_at: '2026-03-02T10:10:00Z' }),
      ),
    ).toMatchObject({ code: WL_CODES.OBSERVATION_IN_FUTURE, status: 422 });
    expect(
      capture(() =>
        planManualObservation({ ...base, observed_at: 'not-a-date' }),
      ),
    ).toMatchObject({ code: WL_CODES.OBSERVATION_INVALID, status: 400 });

    // A correction links the original, which stays on record and visible.
    const fix = planManualObservation({
      ...base,
      observed_at: '2026-03-02T07:50:00Z',
      corrects: { id: 'obs-1', superseded_by: null },
    });
    expect(fix.corrects_id).toBe('obs-1');
    expect(
      capture(() =>
        planManualObservation({
          ...base,
          corrects: { id: 'obs-1', superseded_by: 'obs-2' },
        }),
      ),
    ).toMatchObject({
      code: WL_CODES.OBSERVATION_ALREADY_CORRECTED,
      status: 409,
    });
    const all = [obs('obs-1', 'ACCEPTED'), obs('obs-2', 'ACCEPTED', 'obs-1')];
    expect(all.map((o) => o.id)).toEqual(['obs-1', 'obs-2']);
    expect(currentObservations(all).map((o) => o.id)).toEqual(['obs-2']);

    // A missing or disputed observation never establishes absence or misconduct.
    expect(
      classifyDayEvidence(dayInput({ observations: [obs('x', 'DISPUTED')] })),
    ).toMatchObject({ absent: false, status: 'DISPUTED' });
    expect(classifyDayEvidence(dayInput())).toMatchObject({ absent: false });
  });

  it('BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event', () => {
    // QR capture is not built here: even a configured capability admits nothing.
    expect(
      capture(() => admitCaptureChannel('QR', cap('QR', true))),
    ).toMatchObject({
      status: 404,
      code: WL_CODES.DISABLED,
    });

    const binding = { staff_id: 's1', device_id: 'dev-1' };
    const scan = {
      token_hash: 'h1',
      device_id: 'dev-1',
      claimed_staff_id: 's1',
    };
    expect(
      evaluateQrScan({ scan, binding, seen_token_hashes: [] }),
    ).toMatchObject({
      trusted: true,
      state: 'ACCEPTED',
      creates_trusted_event: true,
      reason: 'OK',
    });

    const replay = evaluateQrScan({ scan, binding, seen_token_hashes: ['h1'] });
    expect(replay).toMatchObject({
      trusted: false,
      creates_trusted_event: false,
      reason: 'REPLAYED',
      observation_gap: true,
      misconduct_evidence: false,
    });
    expect(
      evaluateQrScan({
        scan: { ...scan, device_id: 'dev-9' },
        binding,
        seen_token_hashes: [],
      }),
    ).toMatchObject({
      trusted: false,
      reason: 'WRONG_DEVICE',
      state: 'DISPUTED',
    });
    expect(
      evaluateQrScan({
        scan: { ...scan, claimed_staff_id: 's2' },
        binding,
        seen_token_hashes: [],
      }),
    ).toMatchObject({
      trusted: false,
      reason: 'WRONG_PERSON',
      state: 'DISPUTED',
    });
    expect(
      evaluateQrScan({ scan, binding: null, seen_token_hashes: [] }),
    ).toMatchObject({
      trusted: false,
      reason: 'NO_BINDING',
      creates_trusted_event: false,
    });

    // The attempt is audited with opaque ids only: no token, no device id.
    expect(replay.audit).toEqual({
      event: 'time.observation.disputed',
      reason: 'REPLAYED',
      staff_id: 's1',
    });
    expect(JSON.stringify(replay.audit)).not.toContain('h1');
    expect(JSON.stringify(replay.audit)).not.toContain('dev-1');
  });

  it('BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality', () => {
    // Exact decimal arithmetic, never floating point.
    expect(parseDays('0.1') + parseDays('0.2')).toBe(parseDays('0.3'));
    expect(formatDays(parseDays('1.5'))).toBe('1.50');
    expect(parseDays(2)).toBe(200);
    for (const bad of ['1.005', '-1', 'abc', '', '1e3', '99999.99']) {
      expect(capture(() => parseDays(bad))).toMatchObject({
        code: WL_CODES.LEAVE_DAYS_INVALID,
        status: 422,
      });
    }

    // The balance is the SUM of the ledger.
    const ledger = [{ entry_type: 'ACCRUAL', days: '1.00' }];
    expect(computeLedgerBalance(ledger)).toEqual({
      hundredths: 100,
      days: '1.00',
    });

    // Two requests for the last day: the first decision wins, the loser sees
    // the new balance and the reason.
    const winner = planLeaveDecision(decisionInput());
    expect(winner).toMatchObject({
      request_state: 'approved',
      approved_days: '1.00',
      remainder_days: '0.00',
      ledger_entry: { entry_type: 'DEBIT', days: '-1.00' },
    });
    const afterWinner = computeLedgerBalance([...ledger, winner.ledger_entry!]);
    expect(afterWinner.days).toBe('0.00');
    expect(
      capture(() =>
        planLeaveDecision(decisionInput({ balance_days: afterWinner.days })),
      ),
    ).toMatchObject({
      code: WL_CODES.LEAVE_BALANCE_INSUFFICIENT,
      status: 409,
      details: { balance_days: '0.00', requested_days: '1.00' },
    });

    // A partial approval at the payroll cutoff: the approved portion is the
    // effective state and the remainder is an explicit denied item.
    const partial = planLeaveDecision(
      decisionInput({
        decision: 'PARTIAL',
        requested_days: '3.00',
        approved_days: '2.00',
        balance_days: '5.00',
        cutoff_passed: true,
      }),
    );
    expect(partial).toMatchObject({
      request_state: 'partially_approved',
      approved_days: '2.00',
      remainder_days: '1.00',
      ledger_entry: { entry_type: 'DEBIT', days: '-2.00' },
    });
    for (const approved of [undefined, '0.00', '3.00', '4.00']) {
      expect(
        capture(() =>
          planLeaveDecision(
            decisionInput({
              decision: 'PARTIAL',
              requested_days: '3.00',
              approved_days: approved,
              balance_days: '5.00',
            }),
          ),
        ),
      ).toMatchObject({ code: WL_CODES.LEAVE_PARTIAL_INVALID, status: 422 });
    }
    // Half days only where the policy version allows them.
    expect(
      capture(() =>
        planLeaveDecision(decisionInput({ requested_days: '0.50' })),
      ),
    ).toMatchObject({ code: WL_CODES.LEAVE_DAYS_INVALID, status: 422 });
    expect(
      planLeaveDecision(
        decisionInput({ requested_days: '0.50', half_days_allowed: true }),
      ).approved_days,
    ).toBe('0.50');

    // A rejection carries a reason and never touches the ledger.
    expect(
      planLeaveDecision(
        decisionInput({
          decision: 'REJECTED',
          reason: 'Cover is not available',
        }),
      ),
    ).toMatchObject({
      request_state: 'rejected',
      approved_days: '0.00',
      ledger_entry: null,
    });
    expect(
      capture(() =>
        planLeaveDecision(decisionInput({ decision: 'REJECTED', reason: ' ' })),
      ),
    ).toMatchObject({ code: WL_CODES.LEAVE_REASON_REQUIRED, status: 422 });
    // Requester and decider differ.
    expect(
      capture(() =>
        planLeaveDecision(decisionInput({ decider_user_id: 'u-requester' })),
      ),
    ).toMatchObject({ code: WL_CODES.LEAVE_SELF_DECISION, status: 403 });

    // Cancellation refunds a debited request once, and only once.
    expect(
      planLeaveCancel({ state: 'approved', decided_days: '1.00' }),
    ).toEqual({
      request_state: 'cancelled',
      refund: { entry_type: 'REFUND', days: '1.00' },
    });
    expect(
      planLeaveCancel({ state: 'partially_approved', decided_days: '2.00' })
        .refund,
    ).toEqual({
      entry_type: 'REFUND',
      days: '2.00',
    });
    expect(planLeaveCancel({ state: 'pending', decided_days: null })).toEqual({
      request_state: 'cancelled',
      refund: null,
    });
    for (const state of ['approved', 'partially_approved']) {
      expect(
        capture(() => planLeaveCancel({ state, decided_days: null })),
      ).toMatchObject({ code: WL_CODES.LEAVE_DAYS_INVALID, status: 422 });
    }
    for (const state of ['cancelled', 'rejected']) {
      expect(
        capture(() => planLeaveCancel({ state, decided_days: null })),
      ).toMatchObject({
        code: WL_CODES.LEAVE_TERMINAL,
        status: 409,
      });
    }

    // Managers and payroll receive category and dates, never the reason,
    // the evidence or the document reference.
    const row = {
      id: 'r1',
      staff_id: 's1',
      leave_type: 'bereavement',
      reason_category: 'BEREAVEMENT',
      reason: 'Funeral of my mother',
      rejection_reason: 'Dates clash',
      handover_notes: 'Keys with the bursar',
      supporting_document_url: 'https://files.example/certificate.pdf',
      start_date: '2026-03-02',
      end_date: '2026-03-04',
      status: 'approved',
      requested_days: '3.00',
      decided_days: '3.00',
      version: 2,
    };
    const asManager = projectLeaveRequest(row, 'MANAGER');
    const asPayroll = projectLeaveRequest(row, 'PAYROLL');
    for (const view of [asManager, asPayroll]) {
      for (const secret of [
        'reason',
        'rejection_reason',
        'handover_notes',
        'supporting_document_url',
        'evidence',
      ]) {
        expect(view).not.toHaveProperty(secret);
      }
      expect(JSON.stringify(view)).not.toMatch(
        /Funeral|Dates clash|certificate|bursar/,
      );
      expect(view).toMatchObject({
        leave_type: 'bereavement',
        start_date: '2026-03-02',
        end_date: '2026-03-04',
      });
    }
    expect(asPayroll).not.toHaveProperty('requested_days');
    expect(projectLeaveRequest(row, 'SELF')).toMatchObject({
      reason: 'Funeral of my mother',
    });
    expect(projectLeaveRequest(row, 'DECIDER')).toMatchObject({
      reason: 'Funeral of my mother',
    });
    expect(
      projectLeaveRequest(
        { ...row, status: 'pending', decided_days: null },
        'PAYROLL',
      ),
    ).not.toHaveProperty('decided_days');

    // Divergence between decisions and the ledger raises the cutoff signal.
    const decisions = [
      { leave_request_version_id: 'v1', approved_days: '1.00' },
    ];
    expect(findLedgerMismatches(decisions, [])).toEqual(['v1']);
    expect(
      findLedgerMismatches(decisions, [
        { leave_request_version_id: 'v1', entry_type: 'DEBIT', days: '-1.00' },
      ]),
    ).toEqual([]);
    expect(
      findLedgerMismatches(decisions, [
        { leave_request_version_id: 'v1', entry_type: 'DEBIT', days: '-0.50' },
      ]),
    ).toEqual(['v1']);
    expect(leaveDivergenceSignal(['v1'])).toBe(WL_SIGNALS.LEAVE_MISMATCH);
    expect(leaveDivergenceSignal([])).toBeNull();

    // During an outage the manual emergency record is reconciled exactly once.
    expect(planEmergencyReconcile({ reconciled_request_id: null })).toEqual({
      create_request: true,
      request_id: null,
    });
    expect(planEmergencyReconcile({ reconciled_request_id: 'req-9' })).toEqual({
      create_request: false,
      request_id: 'req-9',
    });
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment', () => {
    const absence = {
      kind: 'ABSENCE_RECORD',
      id: 'abs-1',
      version: 1,
      current_version: 1,
      verified: false,
    };
    const plan = planAssessment(
      assessmentInput({ sources: [absence], ratings: { C1: 1 } }),
    );
    // A low rating and an absence record commit no pay, promotion, discipline
    // or termination effect.
    expect(plan.effects).toEqual({
      pay: null,
      promotion: null,
      discipline: null,
      termination: null,
    });
    expect(() => assertNoEmploymentEffect(plan.effects)).not.toThrow();
    expect(
      capture(() =>
        assertNoEmploymentEffect({ ...plan.effects, discipline: 'WARNING' }),
      ),
    ).toMatchObject({
      code: WL_CODES.EFFECT_NOT_ADMITTED,
      status: 422,
      signal: WL_SIGNALS.OPAQUE_ADVERSE,
    });
    expect(
      capture(() => assertNoEmploymentEffect({ ...plan.effects, pay: -10 })),
    ).toMatchObject({ code: WL_CODES.EFFECT_NOT_ADMITTED });

    // Health data, protected traits and opaque analytics are never inputs,
    // even if a criterion lists them.
    for (const kind of ['HEALTH', 'PROTECTED_TRAIT', 'OPAQUE_ANALYTIC']) {
      expect(
        capture(() =>
          planAssessment(
            assessmentInput({
              sources: [
                {
                  kind,
                  id: 'x',
                  version: 1,
                  current_version: 1,
                  verified: false,
                },
              ],
              criteria: {
                id: 'crit-2',
                version: 2,
                current_version: 2,
                permitted_sources: [kind],
                codes: ['C1'],
              },
            }),
          ),
        ),
      ).toMatchObject({ code: WL_CODES.SOURCE_FORBIDDEN, status: 422 });
    }
    // Absence is a permitted input only when the criteria declare it.
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({
            sources: [absence],
            criteria: {
              id: 'crit-2',
              version: 2,
              current_version: 2,
              permitted_sources: [],
              codes: ['C1'],
            },
          }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.SOURCE_NOT_PERMITTED, status: 422 });

    // The employee inspects the permitted evidence, responds and appeals.
    const stored = {
      ...plan,
      subject_user_id: 'u-subject',
      assessor_user_id: 'u-assessor',
    };
    expect(employeeAssessmentView(stored, 'u-subject')).toMatchObject({
      can_respond: true,
      can_appeal: true,
      evidence: [{ kind: 'ABSENCE_RECORD', id: 'abs-1', version: 1 }],
      criteria_version: 2,
    });
    expect(employeeAssessmentView(stored, 'u-assessor')).toMatchObject({
      can_respond: false,
      can_appeal: false,
    });
    expect(
      capture(() => employeeAssessmentView(stored, 'u-stranger')),
    ).toMatchObject({
      code: WL_CODES.SCOPE_NOT_FOUND,
      status: 404,
    });
  });

  it('BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence', () => {
    const missing = classifyDayEvidence(dayInput());
    expect(missing).toMatchObject({
      status: 'UNRESOLVED',
      label: 'Time evidence unresolved',
      absent: false,
      actions: ['ADD_MANUAL_ENTRY'],
    });
    expect(missing.layers).toEqual({
      scheduled: true,
      observed: false,
      leave: false,
      approved: false,
      payroll: false,
    });
    // A failed capture row is a gap, a disputed one needs review; neither is absence.
    expect(
      classifyDayEvidence(dayInput({ observations: [obs('g', 'GAP')] })),
    ).toMatchObject({
      status: 'UNRESOLVED',
      absent: false,
    });
    expect(
      classifyDayEvidence(dayInput({ observations: [obs('d', 'DISPUTED')] })),
    ).toMatchObject({
      status: 'DISPUTED',
      absent: false,
      disputed_observation_ids: ['d'],
    });
    // The five layers stay distinct.
    const observed = classifyDayEvidence(
      dayInput({ observations: [obs('o', 'ACCEPTED')] }),
    );
    expect(observed).toMatchObject({
      status: 'OBSERVED',
      observation_ids: ['o'],
    });
    expect(observed.layers).toMatchObject({
      scheduled: true,
      observed: true,
      approved: false,
    });
    const approved = classifyDayEvidence(
      dayInput({
        observations: [obs('o', 'ACCEPTED')],
        approved_entry: { minutes: 480 },
        payroll_input: true,
      }),
    );
    expect(approved).toMatchObject({ status: 'APPROVED' });
    expect(approved.layers).toEqual({
      scheduled: true,
      observed: true,
      leave: false,
      approved: true,
      payroll: true,
    });
    expect(
      classifyDayEvidence(
        dayInput({ leave: { request_id: 'r1', state: 'approved' } }),
      ),
    ).toMatchObject({ status: 'ON_LEAVE', actions: [] });
    expect(classifyDayEvidence(dayInput({ scheduled: false }))).toMatchObject({
      status: 'NOT_SCHEDULED',
      absent: false,
      actions: [],
    });
    // No state called absence exists anywhere in the evidence model.
    expect(DAY_EVIDENCE_STATUSES.map((s) => s.toLowerCase())).not.toContain(
      'absent',
    );

    // Location and biometric capture stay disabled without approvals.
    expect(CAPTURE_CHANNELS).toEqual([
      'MANUAL',
      'QR',
      'CARD',
      'LOCATION',
      'BIOMETRIC',
    ]);
    expect(BUILT_CHANNELS).toEqual(['MANUAL']);
    for (const channel of ['LOCATION', 'BIOMETRIC'] as const) {
      expect(capture(() => admitCaptureChannel(channel, null))).toMatchObject({
        status: 404,
      });
    }
    // Manual capture, when granted for the leaf, is admitted.
    expect(() =>
      admitCaptureChannel('MANUAL', cap('MANUAL', true)),
    ).not.toThrow();
    expect(
      capture(() => admitCaptureChannel('MANUAL', cap('MANUAL', false))),
    ).toMatchObject({
      status: 404,
    });

    // The timesheet draft is still prepared (a manual timesheet stays available).
    const draft = buildTimesheetDraft([missing, observed]);
    expect(draft).toMatchObject({ state: 'DRAFT', approved_by: null });
    expect(draft.flags.unresolved_days).toBe(1);
  });

  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet', () => {
    const days = [
      classifyDayEvidence(
        dayInput({ date: '2026-03-02', observations: [obs('o1', 'ACCEPTED')] }),
      ),
      classifyDayEvidence(dayInput({ date: '2026-03-03' })),
      classifyDayEvidence(
        dayInput({ date: '2026-03-04', observations: [obs('o2', 'DISPUTED')] }),
      ),
      classifyDayEvidence(
        dayInput({
          date: '2026-03-05',
          leave: { request_id: 'r1', state: 'approved' },
        }),
      ),
    ];
    // Computing events and schedule totals only ever yields an unapproved draft.
    const draft = buildTimesheetDraft(days, {
      '2026-03-02': 480,
      '2026-03-03': 480,
      '2026-03-04': 480,
      '2026-03-05': 480,
    });
    expect(draft).toMatchObject({
      state: 'DRAFT',
      approved_by: null,
      approved_at: null,
      flags: {
        disputed_entries: true,
        leave_overlap: true,
        unresolved_days: 1,
      },
    });
    expect(draft.entries.map((e) => e.status)).toEqual([
      'OBSERVED',
      'UNRESOLVED',
      'DISPUTED',
      'ON_LEAVE',
    ]);
    // Schedule totals are proposals for observed days only: never for gaps or leave.
    expect(draft.entries.map((e) => e.proposed_minutes)).toEqual([
      480, 0, 0, 0,
    ]);

    const current = {
      version: 1,
      state: 'DRAFT' as const,
      flags: draft.flags,
      subject_user_id: 'u-subject',
    };
    const review = {
      disputed_entries: true,
      leave_overlap: true,
      unresolved_days: true,
    };
    // The subject cannot approve their own timesheet.
    expect(
      capture(() =>
        planTimesheetDecision(current, {
          kind: 'APPROVE',
          expected_version: 1,
          actor_user_id: 'u-subject',
          review,
        }),
      ),
    ).toMatchObject({ code: WL_CODES.TIMESHEET_SELF_APPROVAL, status: 403 });
    // Disputed entries, leave overlap and unresolved days need explicit review.
    expect(
      capture(() =>
        planTimesheetDecision(current, {
          kind: 'APPROVE',
          expected_version: 1,
          actor_user_id: 'u-mgr',
          review: {},
        }),
      ),
    ).toMatchObject({
      code: WL_CODES.TIMESHEET_REVIEW_REQUIRED,
      status: 422,
      details: {
        missing: ['disputed_entries', 'leave_overlap', 'unresolved_days'],
      },
    });
    expect(
      capture(() =>
        planTimesheetDecision(current, {
          kind: 'APPROVE',
          expected_version: 1,
          actor_user_id: 'u-mgr',
          review: { disputed_entries: true },
        }),
      ).details,
    ).toEqual({ missing: ['leave_overlap', 'unresolved_days'] });
    // A stale version needs a fresh review.
    expect(
      capture(() =>
        planTimesheetDecision(
          { ...current, version: 2 },
          {
            kind: 'APPROVE',
            expected_version: 1,
            actor_user_id: 'u-mgr',
            review,
          },
        ),
      ),
    ).toMatchObject({
      code: WL_CODES.TIMESHEET_STALE,
      status: 409,
      details: { expected_version: 1, current_version: 2 },
    });
    // Approval creates a new version and keeps the original observations.
    expect(
      planTimesheetDecision(current, {
        kind: 'APPROVE',
        expected_version: 1,
        actor_user_id: 'u-mgr',
        review,
      }),
    ).toMatchObject({
      next_version: 2,
      next_state: 'APPROVED',
      prior_version: 1,
      approved_by: 'u-mgr',
      preserves_original_entries: true,
    });
    // A correction is also a new version, and it is not an approval.
    expect(
      planTimesheetDecision(current, {
        kind: 'CORRECT',
        expected_version: 1,
        actor_user_id: 'u-mgr',
        review: {},
      }),
    ).toMatchObject({
      next_version: 2,
      next_state: 'CORRECTED',
      approved_by: null,
    });
    // A clean timesheet needs no extra review, and an approved one cannot be approved again.
    const clean = {
      version: 3,
      state: 'DRAFT' as const,
      flags: {
        disputed_entries: false,
        leave_overlap: false,
        unresolved_days: 0,
      },
      subject_user_id: 'u-subject',
    };
    expect(
      planTimesheetDecision(clean, {
        kind: 'APPROVE',
        expected_version: 3,
        actor_user_id: 'u-mgr',
        review: {},
      }).next_state,
    ).toBe('APPROVED');
    expect(
      capture(() =>
        planTimesheetDecision(
          { ...clean, state: 'APPROVED' },
          {
            kind: 'APPROVE',
            expected_version: 3,
            actor_user_id: 'u-mgr',
            review: {},
          },
        ),
      ),
    ).toMatchObject({ code: WL_CODES.TIMESHEET_ALREADY_APPROVED, status: 409 });
    expect(
      approvedMinutesTotal([
        { approved_minutes: 480 },
        { approved_minutes: 0 },
        { approved_minutes: null },
      ]),
    ).toBe(480);
  });

  it('BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule', () => {
    const versions = [
      sched(1, '2026-01-05', null, 'PUBLISHED', [MONDAY_SHIFT]),
    ];
    const draft = planScheduleDraft(versions, {
      expected_version: 1,
      effective_from: '2026-02-02',
      shifts: [MONDAY_SHIFT],
    });
    expect(draft).toMatchObject({
      version: 2,
      prior_version_id: 'sched-1',
      status: 'DRAFT',
    });
    expect(
      capture(() =>
        planScheduleDraft(versions, {
          expected_version: 0,
          effective_from: '2026-02-02',
          shifts: [MONDAY_SHIFT],
        }),
      ),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_STALE_BASE, status: 409 });
    expect(
      capture(() =>
        planScheduleDraft(versions, {
          expected_version: 1,
          effective_from: '2026-01-05',
          shifts: [MONDAY_SHIFT],
        }),
      ),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_OVERLAP, status: 409 });

    // Publishing for a later date closes the prior schedule the day before and
    // records the employee notice obligation.
    const withDraft = [
      ...versions,
      sched(2, '2026-02-02', null, 'DRAFT', [MONDAY_SHIFT]),
    ];
    const publish = planSchedulePublish(withDraft, 2, {
      notice_ref: 'NOTICE-2026-02',
    });
    expect(publish).toMatchObject({
      publish: { id: 'sched-2' },
      close_prior: { id: 'sched-1', effective_to: '2026-02-01' },
      notice: { recorded: true, notice_ref: 'NOTICE-2026-02' },
    });
    // A schedule is planned work: no observation, timesheet, leave decision or
    // payroll input is created or implied.
    expect(publish.side_effects).toEqual({
      time_observations: 0,
      timesheets: 0,
      leave_decisions: 0,
      payroll_input_count: 0,
    });
    expect(() => assertScheduleIsPlanOnly(publish.side_effects)).not.toThrow();
    expect(
      capture(() =>
        assertScheduleIsPlanOnly({ ...publish.side_effects, timesheets: 1 }),
      ),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_NOT_EVIDENCE, status: 422 });
    // The prior schedule stays effective for its own dates; planned minutes are
    // never attendance.
    const history = [
      sched(1, '2026-01-05', '2026-02-01', 'PUBLISHED', [MONDAY_SHIFT]),
      sched(2, '2026-02-02', null, 'PUBLISHED', [
        { weekday: 1, starts_at: '09:00', ends_at: '15:00' },
      ]),
    ];
    expect(scheduledMinutesOn('2026-01-12', history)).toBe(510);
    expect(scheduledMinutesOn('2026-02-09', history)).toBe(360);
    expect(scheduledMinutesOn('2026-02-10', history)).toBe(0);
    expect(scheduledMinutesOn('2025-12-29', history)).toBe(0);
    // Notice is mandatory; a draft is published once.
    expect(
      capture(() => planSchedulePublish(withDraft, 2, { notice_ref: ' ' })),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_NOTICE_REQUIRED, status: 422 });
    expect(
      capture(() => planSchedulePublish(withDraft, 1, { notice_ref: 'N' })),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_NOT_DRAFT, status: 409 });
    expect(
      capture(() => planSchedulePublish(withDraft, 9, { notice_ref: 'N' })),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_NOT_FOUND, status: 404 });
    // The first schedule has no prior to close.
    expect(
      planSchedulePublish([sched(1, '2026-01-05', null, 'DRAFT')], 1, {
        notice_ref: 'N-1',
      }).close_prior,
    ).toBeNull();
  });

  it('BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort', () => {
    const timesheet = {
      kind: 'TIMESHEET' as const,
      id: 'tsv-2',
      state: 'APPROVED',
      staff_id: 's1',
      superseded: false,
      quantity: '2400',
      unit: 'MINUTES' as const,
    };
    const base = {
      cohort_id: 'c1',
      staff_id: 's1',
      existing: [],
      adjusts_id: null,
    };
    const admitted = planPayrollTimeInput({ ...base, source: timesheet });
    // Approved inputs reference their exact source version.
    expect(admitted).toEqual({
      source_kind: 'TIMESHEET',
      source_id: 'tsv-2',
      unit: 'MINUTES',
      quantity: '2400.00',
      adjusts_id: null,
      is_adjustment: false,
    });
    // Unapproved clock data and unapproved timesheets cannot change pay.
    expect(
      capture(() =>
        planPayrollTimeInput({
          ...base,
          source: { ...timesheet, kind: 'OBSERVATION' as never },
        }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_UNAPPROVED, status: 422 });
    for (const state of ['DRAFT', 'CORRECTED']) {
      expect(
        capture(() =>
          planPayrollTimeInput({ ...base, source: { ...timesheet, state } }),
        ),
      ).toMatchObject({ code: WL_CODES.PAYROLL_UNAPPROVED, status: 422 });
    }
    // Conflicting (superseded) versions are rejected.
    expect(
      capture(() =>
        planPayrollTimeInput({
          ...base,
          source: { ...timesheet, superseded: true },
        }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_CONFLICTING, status: 422 });
    // The source must belong to the employee in the cohort.
    expect(
      capture(() =>
        planPayrollTimeInput({
          ...base,
          source: { ...timesheet, staff_id: 's2' },
        }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_SCOPE, status: 404 });
    // Approved leave (full or partial) is admitted as days.
    const leave = {
      kind: 'LEAVE' as const,
      id: 'dec-1',
      state: 'PARTIAL',
      staff_id: 's1',
      superseded: false,
      quantity: '2',
      unit: 'DAYS' as const,
    };
    expect(planPayrollTimeInput({ ...base, source: leave })).toMatchObject({
      source_kind: 'LEAVE',
      unit: 'DAYS',
      quantity: '2.00',
    });
    expect(
      capture(() =>
        planPayrollTimeInput({
          ...base,
          source: { ...leave, state: 'REJECTED' },
        }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_UNAPPROVED });
    expect(
      capture(() =>
        planPayrollTimeInput({ ...base, source: { ...leave, quantity: '0' } }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_QUANTITY_INVALID, status: 422 });
    // A normal month of approved time is far above 10,000 minutes: the quantity
    // is validated as minutes (a whole number up to a full 62-day period), not as
    // leave days, and anything outside that is a quantity error, never "unapproved".
    for (const minutes of [
      '10000',
      '10560',
      '29760',
      String(MAX_PAYROLL_MINUTES),
    ]) {
      expect(
        planPayrollTimeInput({
          ...base,
          source: { ...timesheet, id: `month-${minutes}`, quantity: minutes },
        }),
      ).toMatchObject({ unit: 'MINUTES', quantity: `${minutes}.00` });
    }
    for (const quantity of [
      String(MAX_PAYROLL_MINUTES + 1),
      '100000',
      '0',
      '-5',
      '10.5',
      '12abc',
      '',
    ]) {
      expect(
        capture(() =>
          planPayrollTimeInput({
            ...base,
            source: { ...timesheet, quantity },
          }),
        ),
      ).toMatchObject({ code: WL_CODES.PAYROLL_QUANTITY_INVALID, status: 422 });
    }
    // A source measured in the wrong unit for its kind is refused the same way.
    expect(
      capture(() =>
        planPayrollTimeInput({
          ...base,
          source: { ...timesheet, unit: 'DAYS' as const, quantity: '2' },
        }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_QUANTITY_INVALID });
    // One input per cohort, employee and source kind; a later correction is an
    // attributable adjustment that links the input it adjusts.
    const existing = [
      {
        id: 'in-1',
        cohort_id: 'c1',
        staff_id: 's1',
        source_kind: 'TIMESHEET' as const,
        adjusts_id: null,
      },
    ];
    expect(
      capture(() =>
        planPayrollTimeInput({ ...base, existing, source: timesheet }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_DUPLICATE, status: 409 });
    const adjustment = planPayrollTimeInput({
      ...base,
      existing,
      adjusts_id: 'in-1',
      source: { ...timesheet, id: 'tsv-3', quantity: '2460' },
    });
    expect(adjustment).toMatchObject({
      adjusts_id: 'in-1',
      is_adjustment: true,
      source_id: 'tsv-3',
      quantity: '2460.00',
    });
    for (const other of [
      { ...existing[0], cohort_id: 'c2' },
      { ...existing[0], staff_id: 's2' },
      { ...existing[0], source_kind: 'LEAVE' as const },
    ]) {
      expect(
        capture(() =>
          planPayrollTimeInput({
            ...base,
            existing: [other],
            adjusts_id: 'in-1',
            source: timesheet,
          }),
        ),
      ).toMatchObject({ code: WL_CODES.PAYROLL_ADJUSTS_UNKNOWN, status: 404 });
    }
    expect(
      capture(() =>
        planPayrollTimeInput({
          ...base,
          existing,
          adjusts_id: 'in-404',
          source: timesheet,
        }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_ADJUSTS_UNKNOWN, status: 404 });
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay', () => {
    const source = {
      kind: 'OBSERVATION_NOTES',
      id: 'n-1',
      version: 3,
      current_version: 3,
      verified: false,
    };
    const ok = planAssessment(assessmentInput({ sources: [source] }));
    // The exact criteria and source versions are retained with the reasons.
    expect(ok).toMatchObject({
      version: 1,
      criteria_version: 2,
      criteria_id: 'crit-2',
      source_versions: [
        { kind: 'OBSERVATION_NOTES', id: 'n-1', version: 3, verified: false },
      ],
      reasons: 'Lesson observations against the published criteria',
      corrects_version: null,
      conflict_check: { passed: true },
    });

    // Ratings rate the published criteria only and are bounded: an unknown
    // criterion, an empty, nested or oversized set and an out-of-scale value are
    // refused before anything is recorded.
    const ratingsError = (ratings: unknown) =>
      capture(() =>
        planAssessment(assessmentInput({ ratings: ratings as never })),
      );
    expect(ratingsError({ C9: 3 })).toMatchObject({
      code: WL_CODES.RATINGS_INVALID,
      status: 422,
      details: { reason: 'UNKNOWN_CRITERION', criterion: 'C9' },
    });
    expect(ratingsError({})).toMatchObject({ details: { reason: 'EMPTY' } });
    expect(ratingsError(null)).toMatchObject({
      details: { reason: 'NOT_AN_OBJECT' },
    });
    expect(ratingsError({ C1: { deep: 1 } })).toMatchObject({
      details: { reason: 'INVALID_VALUE' },
    });
    expect(ratingsError({ C1: Number.NaN })).toMatchObject({
      details: { reason: 'INVALID_VALUE' },
    });
    expect(ratingsError({ C1: MAX_RATING_NUMBER + 1 })).toMatchObject({
      details: { reason: 'INVALID_VALUE' },
    });
    expect(ratingsError({ C1: 'x'.repeat(MAX_RATING_TEXT + 1) })).toMatchObject(
      { details: { reason: 'INVALID_VALUE' } },
    );
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({
            criteria: {
              id: 'crit-2',
              version: 2,
              current_version: 2,
              permitted_sources: [],
              codes: Array.from({ length: MAX_RATINGS + 1 }, (_, i) => `K${i}`),
            },
            ratings: Object.fromEntries(
              Array.from({ length: MAX_RATINGS + 1 }, (_, i) => [`K${i}`, 1]),
            ),
          }),
        ),
      ),
    ).toMatchObject({ details: { reason: 'TOO_MANY' } });
    expect(
      planAssessment(assessmentInput({ ratings: { C1: 'Exceeds' } })).ratings,
    ).toEqual({ C1: 'Exceeds' });
    // Evidence the server verified keeps that mark; asserted evidence is marked.
    expect(
      planAssessment(
        assessmentInput({
          sources: [{ ...source, verified: true }],
        }),
      ).source_versions[0],
    ).toMatchObject({ verified: true });

    // Wrong employee or school: not found, no existence leak.
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({
            assessor: { user_id: 'u-assessor', organization_ids: ['o-other'] },
          }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.SCOPE_NOT_FOUND, status: 404 });
    // Wrong purpose.
    for (const purpose of ['DISCIPLINE', 'PAY_REVIEW', 'TERMINATION', '']) {
      expect(
        capture(() => planAssessment(assessmentInput({ purpose }))),
      ).toMatchObject({
        code: WL_CODES.PURPOSE_NOT_PERMITTED,
        status: 422,
      });
    }
    expect(
      planAssessment(assessmentInput({ purpose: 'DEVELOPMENT' })).version,
    ).toBe(1);
    // Conflicts: the assessor is the subject, or a conflict is declared.
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({
            assessor: { user_id: 'u-subject', organization_ids: ['o1'] },
          }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.ASSESSMENT_CONFLICT, status: 409 });
    expect(
      capture(() =>
        planAssessment(assessmentInput({ declared_conflict: true })),
      ),
    ).toMatchObject({ code: WL_CODES.ASSESSMENT_CONFLICT, status: 409 });
    // Stale criteria and stale evidence return a reviewable conflict naming both versions.
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({
            criteria: {
              id: 'crit-1',
              version: 1,
              current_version: 2,
              permitted_sources: [],
              codes: ['C1'],
            },
          }),
        ),
      ),
    ).toMatchObject({
      code: WL_CODES.CRITERIA_STALE,
      status: 409,
      details: { requested_version: 1, current_version: 2 },
    });
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({ sources: [{ ...source, version: 2 }] }),
        ),
      ),
    ).toMatchObject({
      code: WL_CODES.EVIDENCE_STALE,
      status: 409,
      details: {
        kind: 'OBSERVATION_NOTES',
        requested_version: 2,
        current_version: 3,
      },
    });
    // A concurrent correction returns a reviewable conflict; a correction links
    // the prior version.
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({ expected_version: 1, current_version: 2 }),
        ),
      ),
    ).toMatchObject({
      code: WL_CODES.ASSESSMENT_STALE,
      status: 409,
      details: { expected_version: 1, current_version: 2 },
    });
    expect(
      planAssessment(
        assessmentInput({
          expected_version: 1,
          current_version: 1,
          corrects_version: 1,
        }),
      ),
    ).toMatchObject({ version: 2, corrects_version: 1 });
    expect(
      capture(() =>
        planAssessment(
          assessmentInput({
            expected_version: 1,
            current_version: 1,
            corrects_version: 5,
          }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.ASSESSMENT_STALE, status: 409 });
    // Replay keeps one version: the same input digests identically, a changed one conflicts.
    expect(requestDigest({ a: 1, b: [1, { c: 2, d: 3 }] })).toBe(
      requestDigest({ b: [1, { d: 3, c: 2 }], a: 1 }),
    );
    expect(requestDigest({ a: 1 })).not.toBe(requestDigest({ a: 2 }));
    expect(classifyReplay(null, 'd1')).toBe('NEW');
    expect(classifyReplay('d1', 'd1')).toBe('REPLAY');
    expect(capture(() => classifyReplay('d1', 'd2'))).toMatchObject({
      code: WL_CODES.INTENT_CONFLICT,
      status: 409,
    });
    // Nothing the assessment does can commit an employment effect.
    expect(ok.effects).toEqual({
      pay: null,
      promotion: null,
      discipline: null,
      termination: null,
    });
  });
});

describe('graph-work-and-leave policy helpers', () => {
  it('computes school-local dates and day arithmetic exactly', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(capture(() => addDays('2026-13-01', 1))).toMatchObject({
      code: WL_CODES.DATE_INVALID,
      status: 400,
    });
    expect(capture(() => addDays('2026-02-30', 1))).toMatchObject({
      code: WL_CODES.DATE_INVALID,
    });
    expect(capture(() => addDays('26-1-1', 1))).toMatchObject({
      code: WL_CODES.DATE_INVALID,
    });
  });

  it('refuses malformed or unbounded schedule shifts', () => {
    for (const shifts of [
      [{ weekday: 0, starts_at: '08:00', ends_at: '09:00' }],
      [{ weekday: 8, starts_at: '08:00', ends_at: '09:00' }],
      [{ weekday: 1, starts_at: '8:00', ends_at: '09:00' }],
      [{ weekday: 1, starts_at: '09:00', ends_at: '09:00' }],
      [{ weekday: 1, starts_at: '10:00', ends_at: '09:00' }],
      [{ weekday: 1, starts_at: '25:00', ends_at: '26:00' }],
      Array.from({ length: 29 }, () => ({
        weekday: 1,
        starts_at: '08:00',
        ends_at: '09:00',
      })),
    ]) {
      expect(
        capture(() =>
          planScheduleDraft([], {
            expected_version: 0,
            effective_from: '2026-02-02',
            shifts,
          }),
        ),
      ).toMatchObject({ code: WL_CODES.SCHEDULE_SHIFT_INVALID, status: 422 });
    }
    expect(
      planScheduleDraft([], {
        expected_version: 0,
        effective_from: '2026-02-02',
        shifts: [MONDAY_SHIFT],
      }),
    ).toMatchObject({ version: 1, prior_version_id: null });
    // A draft is not part of the planned minutes until it is published.
    expect(
      scheduledMinutesOn('2026-02-02', [
        sched(1, '2026-01-05', null, 'DRAFT', [MONDAY_SHIFT]),
      ]),
    ).toBe(0);
  });

  it('keeps capture-channel admission closed for every unbuilt channel', () => {
    for (const channel of CAPTURE_CHANNELS.filter((c) => c !== 'MANUAL')) {
      expect(
        capture(() =>
          admitCaptureChannel(channel, cap(channel, true, 'IA', 'ALT')),
        ),
      ).toMatchObject({
        status: 404,
        code: WL_CODES.DISABLED,
      });
    }
    expect(
      capture(() =>
        assertCapabilityConfig('QR', {
          enabled: true,
          impact_assessment_id: null,
          accessible_alternative_id: null,
        }),
      ),
    ).toMatchObject({ code: WL_CODES.NOT_BUILT, status: 422 });
    expect(
      assertCapabilityConfig('MANUAL', {
        enabled: true,
        impact_assessment_id: null,
        accessible_alternative_id: null,
      }).enabled,
    ).toBe(true);
    expect(
      capture(() => assertNoMonitoringFields('not-an-object' as never)),
    ).toMatchObject({ status: 400 });
  });

  it('rejects unusable ledger inputs and balances', () => {
    expect(computeLedgerBalance([])).toEqual({ hundredths: 0, days: '0.00' });
    expect(
      computeLedgerBalance([
        { entry_type: 'OPENING_LEGACY', days: '10.00' },
        { entry_type: 'DEBIT', days: '-2.50' },
        { entry_type: 'REFUND', days: '0.50' },
      ]),
    ).toEqual({ hundredths: 800, days: '8.00' });
    expect(formatDays(-250)).toBe('-2.50');
    expect(formatDays(5)).toBe('0.05');
    expect(
      capture(() =>
        planLeaveDecision(decisionInput({ requested_days: '0.00' })),
      ),
    ).toMatchObject({ code: WL_CODES.LEAVE_DAYS_INVALID });
    expect(
      capture(() =>
        planLeaveDecision(decisionInput({ decision: 'UNKNOWN' as never })),
      ),
    ).toMatchObject({ code: WL_CODES.LEAVE_DECISION_INVALID, status: 400 });
  });
  it('digests dates and undefined stably', () => {
    expect(requestDigest(new Date('2026-03-02T00:00:00.000Z'))).toBe(
      requestDigest('2026-03-02T00:00:00.000Z'),
    );
    expect(requestDigest(undefined)).toBe(requestDigest(undefined));
    expect(requestDigest({ a: undefined, b: 1 })).toBe(requestDigest({ b: 1 }));
  });

  it('plans term corrections, closed heads and bounded changes', () => {
    const history = [
      term(1, '2025-01-01', '2025-12-31'),
      term(2, '2026-01-01', '2026-06-30'),
    ];
    // Correcting a version that does not exist, or one already corrected.
    expect(
      capture(() =>
        planTermChange(
          history,
          change({ expected_version: 2, corrects_version: 7 }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.TERMS_NOT_FOUND, status: 404 });
    const corrected = [
      term(1, '2025-01-01', '2025-12-31', { superseded_by_id: 'term-2' }),
      term(2, '2025-01-01', '2025-12-31'),
    ];
    expect(
      capture(() =>
        planTermChange(
          corrected,
          change({ expected_version: 2, corrects_version: 1 }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.TERMS_ALREADY_CORRECTED, status: 409 });
    // A correction keeps the dates of the version it corrects.
    expect(
      capture(() =>
        planTermChange(
          history,
          change({
            expected_version: 2,
            corrects_version: 2,
            effective_from: '2026-02-01',
          }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.TERMS_CORRECTION_DATES, status: 422 });
    expect(
      planTermChange(
        history,
        change({
          expected_version: 2,
          corrects_version: 2,
          effective_from: '2026-01-01',
        }),
      ),
    ).toMatchObject({ version: 3, effective_to: '2026-06-30' });
    // Bounded changes: an end date before the start date is refused.
    expect(
      capture(() =>
        planTermChange(
          history,
          change({
            expected_version: 2,
            effective_from: '2026-09-01',
            effective_to: '2026-08-01',
          }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.DATE_INVALID, status: 400 });
    // A change after a closed head leaves a gap and closes nothing.
    const gap = planTermChange(
      history,
      change({
        expected_version: 2,
        effective_from: '2026-09-01',
        effective_to: '2026-12-31',
      }),
    );
    expect(gap).toMatchObject({
      close_prior: null,
      effective_to: '2026-12-31',
    });
    // Starting inside a closed head's range overlaps it.
    expect(
      capture(() =>
        planTermChange(
          history,
          change({ expected_version: 2, effective_from: '2026-03-01' }),
        ),
      ),
    ).toMatchObject({
      code: WL_CODES.TERMS_OVERLAP,
      signal: WL_SIGNALS.CONFLICTING_TERMS,
    });
    // The head is the live version with the latest start, even if older rows follow it.
    const unordered = [
      term(2, '2026-01-01'),
      term(1, '2025-01-01', '2025-12-31'),
    ];
    expect(
      planTermChange(
        unordered,
        change({ expected_version: 2, effective_from: '2026-05-01' }),
      ).close_prior,
    ).toEqual({ id: 'term-2', effective_to: '2026-04-30' });
    // A start date is required for a change.
    expect(
      capture(() =>
        planTermChange(
          history,
          change({ expected_version: 2, effective_from: undefined }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.DATE_INVALID });
  });

  it('refuses overlapping schedule publication and publishes after a closed schedule', () => {
    const overlapping = [
      sched(1, '2026-01-05', '2026-03-01', 'PUBLISHED'),
      sched(2, '2026-02-01', null, 'DRAFT'),
    ];
    expect(
      capture(() => planSchedulePublish(overlapping, 2, { notice_ref: 'N' })),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_OVERLAP, status: 409 });
    const backdated = [
      sched(1, '2026-03-01', null, 'PUBLISHED'),
      sched(2, '2026-02-01', null, 'DRAFT'),
    ];
    expect(
      capture(() => planSchedulePublish(backdated, 2, { notice_ref: 'N' })),
    ).toMatchObject({ code: WL_CODES.SCHEDULE_OVERLAP });
    const closed = [
      sched(1, '2026-01-05', '2026-01-31', 'PUBLISHED'),
      sched(2, '2026-02-02', null, 'DRAFT'),
      sched(3, '2025-06-01', '2025-12-31', 'PUBLISHED'),
    ];
    expect(
      planSchedulePublish(closed, 2, { notice_ref: 'N' }).close_prior,
    ).toBeNull();
  });

  it('still requires approvals when a channel is eventually built', () => {
    const everything = [...CAPTURE_CHANNELS];
    expect(
      capture(() =>
        admitCaptureChannel(
          'LOCATION',
          cap('LOCATION', true, 'IA-1', null),
          everything,
        ),
      ),
    ).toMatchObject({ status: 404, code: WL_CODES.DISABLED });
    expect(() =>
      admitCaptureChannel(
        'LOCATION',
        cap('LOCATION', true, 'IA-1', 'ALT-1'),
        everything,
      ),
    ).not.toThrow();
    // The refusal never says which condition failed.
    const reasons = [
      capture(() => admitCaptureChannel('LOCATION', null, everything)),
      capture(() =>
        admitCaptureChannel('LOCATION', cap('LOCATION', true), everything),
      ),
      capture(() => admitCaptureChannel('QR', cap('QR', true))),
    ];
    expect(new Set(reasons.map((e) => e.message)).size).toBe(1);
    expect(reasons.map((e) => e.internal.reason)).toEqual([
      'NO_GRANT',
      'APPROVALS_MISSING',
      'NOT_BUILT',
    ]);
  });

  it('plans manual entries from instants, and refuses unattributed ones', () => {
    const now = new Date('2026-03-02T10:00:00Z');
    const entry = planManualObservation({
      entered_by: 'user-hr',
      subject_user_id: null,
      observed_at: new Date('2026-03-02T09:00:00Z'),
      now,
      uncertainty_seconds: 0,
      corrects: null,
    });
    expect(entry.observed_at).toEqual(new Date('2026-03-02T09:00:00Z'));
    expect(entry.subject_user_id).toBeNull();
    expect(
      capture(() =>
        planManualObservation({
          entered_by: '  ',
          subject_user_id: null,
          observed_at: now,
          now,
          uncertainty_seconds: 0,
          corrects: null,
        }),
      ),
    ).toMatchObject({ code: WL_CODES.OBSERVATION_INVALID, status: 400 });
  });

  it('refuses malformed ledger values and incomplete leave decisions', () => {
    expect(
      capture(() =>
        computeLedgerBalance([{ entry_type: 'DEBIT', days: 'abc' }]),
      ),
    ).toMatchObject({ code: WL_CODES.LEAVE_DAYS_INVALID });
    expect(
      capture(() =>
        planLeaveDecision(
          decisionInput({
            decision: 'PARTIAL',
            requested_days: '3.00',
            approved_days: '1.00',
            reason: '',
          }),
        ),
      ),
    ).toMatchObject({ code: WL_CODES.LEAVE_REASON_REQUIRED });
    expect(
      capture(() => planLeaveCancel({ state: 'approved', decided_days: null })),
    ).toMatchObject({ code: WL_CODES.LEAVE_DAYS_INVALID });
    // Projection skips fields the row does not carry.
    expect(
      projectLeaveRequest({ id: 'r1', status: 'pending' }, 'MANAGER'),
    ).toEqual({
      id: 'r1',
      status: 'pending',
    });
    // A rejected decision has no debit to reconcile.
    expect(
      findLedgerMismatches(
        [{ leave_request_version_id: 'v9', approved_days: '0.00' }],
        [],
      ),
    ).toEqual([]);
    // Cutoff passes through to the plan.
    expect(
      planLeaveDecision(decisionInput({ cutoff_passed: true }))
        .effective_at_cutoff,
    ).toBe(true);
  });

  it('requires reasons for an assessment and a valid quantity for payroll', () => {
    expect(
      capture(() => planAssessment(assessmentInput({ reasons: '  ' }))),
    ).toMatchObject({ code: WL_CODES.REASONS_REQUIRED, status: 422 });
    const timesheet = {
      kind: 'TIMESHEET' as const,
      id: 'tsv-1',
      state: 'APPROVED',
      staff_id: 's1',
      superseded: false,
      quantity: '12abc',
      unit: 'MINUTES' as const,
    };
    expect(
      capture(() =>
        planPayrollTimeInput({
          cohort_id: 'c1',
          staff_id: 's1',
          source: timesheet,
          existing: [],
          adjusts_id: null,
        }),
      ),
    ).toMatchObject({ code: WL_CODES.PAYROLL_QUANTITY_INVALID, status: 422 });
  });
});
