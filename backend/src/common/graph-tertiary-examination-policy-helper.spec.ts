import * as policy from './graph-tertiary-examination-policy-helper';
import type {
  AdverseSuiteEntry,
  ExamRelationDescriptor,
} from './graph-tertiary-examination-policy-helper';
import { localWallTimeToInstant } from '../university/university-exam-venue-safety.helper';
import { seatPlanDigest } from '../university/university-exam-seat-plan.helper';

/**
 * BPB-TERTIARY-EXAMINATION D2: one case per ac_map entry of the Test Coverage
 * Map (features/feature-87-tertiary-examination.md). Each case drives the pure
 * policy verdicts with the allowed path and the refusals the scenario names.
 */
const OPENS = new Date('2026-11-01T06:00:00.000Z');
const CLOSES = new Date('2026-11-30T06:00:00.000Z');
const TZ = 'Africa/Lusaka';
const NOW = new Date('2026-11-10T08:00:00.000Z');
const DAY = 86_400_000;

const scoped: ExamRelationDescriptor = {
  relation: 'exam_registrations',
  columns: ['id', 'tenant_id', 'organization_id', 'component_id', 'version'],
  references: [
    {
      columns: ['tenant_id', 'organization_id', 'component_id'],
      target: 'exam_components',
    },
  ],
  uniques: [['tenant_id', 'organization_id', 'component_id', 'attempt_no']],
  versionColumn: 'version',
  registrationDeadlineFrom: 'window_closes_at',
};

const evidence = (kind: string, overrides: Record<string, unknown> = {}) => ({
  evidence_kind: kind,
  valid_from: new Date(NOW.getTime() - DAY),
  valid_until: new Date(NOW.getTime() + DAY),
  withdrawn_at: null as Date | null,
  ...overrides,
});
const allEvidence = () =>
  ['accessibility', 'safety_inspection', 'power', 'equipment'].map((k) =>
    evidence(k),
  );

const refs = {
  custody_ref: 'c',
  identity_ref: 'i',
  accessible_participation_ref: 'a',
  timing_ref: 't',
  submission_receipt_ref: 's',
  interruption_recovery_ref: 'r',
};

const grading = {
  moderation_required: true,
  board_approval_required: true,
  separation_required: true,
};

const suiteEntry = (
  case_id: string,
  overrides: Partial<AdverseSuiteEntry> = {},
): AdverseSuiteEntry => ({
  case_id,
  status: 'covered',
  expected_outcome: 'exact refusal',
  evidence_kind: 'service_behaviour_test',
  source: 'spec.ts',
  ...overrides,
});

describe('BPB-TERTIARY-EXAMINATION policy', () => {
  it('BP-BLUEPRINT-0558-AC-001 Written exam approved; oral, digital or practical sitting stays gated', () => {
    const approvals = [
      { exam_mode: 'written', status: 'approved', activation_version: 1 },
    ];
    expect(policy.examModeEnabled('written', approvals)).toEqual({
      allowed: true,
      reason: 'MODE_APPROVED',
    });
    for (const mode of [
      'oral',
      'digital',
      'practical',
      'competency',
      'external',
    ]) {
      expect(policy.examModeEnabled(mode, approvals)).toEqual({
        allowed: false,
        reason: 'MODE_NOT_APPROVED',
      });
    }
    // An alternative mode binds its own approval: a later withdrawal wins.
    const oral = [
      ...approvals,
      { exam_mode: 'oral', status: 'approved', activation_version: 1 },
      { exam_mode: 'oral', status: 'withdrawn', activation_version: 2 },
    ];
    expect(policy.examModeEnabled('oral', oral).reason).toBe('MODE_WITHDRAWN');
    expect(policy.examModeEnabled('telepathic', approvals).reason).toBe(
      'UNKNOWN_EXAM_MODE',
    );
    // Enabled alternatives also need their own custody evidence (FR-016).
    expect(
      policy.modeCustodyComplete('oral', [{ exam_mode: 'written', ...refs }])
        .allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0559-AC-001 Tenant-only foreign keys or created_at as a deadline are rejected in review', () => {
    expect(policy.examSchemaScopeSafe([scoped])).toEqual({
      safe: true,
      violations: [],
    });
    const tenantOnly: ExamRelationDescriptor = {
      relation: 'university_exam_registrations',
      columns: ['id', 'tenant_id', 'exam_period_id', 'created_at'],
      references: [
        { columns: ['tenant_id', 'exam_period_id'], target: 'exam_period' },
      ],
      uniques: [['tenant_id', 'intent_id']],
      versionColumn: null,
      registrationDeadlineFrom: 'created_at',
    };
    const review = policy.examSchemaScopeSafe([scoped, tenantOnly]);
    expect(review.safe).toBe(false);
    expect(review.violations.map((v) => v.kind).sort()).toEqual([
      'CREATED_AT_DEADLINE',
      'MISSING_LEAF_SCHOOL_SCOPE',
      'MISSING_VERSION_PROVENANCE',
      'TENANT_ONLY_FOREIGN_KEY',
      'UNSCOPED_UNIQUE',
    ]);
    expect(
      review.violations.every(
        (v) => v.relation === 'university_exam_registrations',
      ),
    ).toBe(true);
    expect(policy.examSchemaScopeSafe([]).safe).toBe(false);
  });

  it('BP-BLUEPRINT-0560-AC-001 Registration at, before and after window boundaries follows the explicit policy', () => {
    const window = {
      status: 'published',
      window_opens_at: OPENS,
      window_closes_at: CLOSES,
      window_start_inclusive: true,
      window_end_inclusive: false,
    };
    const at = (d: Date, w = window) =>
      policy.registrationWindowState(w, d, TZ).state;
    expect(at(OPENS)).toBe('open');
    expect(at(new Date(OPENS.getTime() - 1))).toBe('not_yet_open');
    expect(at(CLOSES)).toBe('closed');
    expect(at(new Date(CLOSES.getTime() - 1))).toBe('open');
    expect(at(CLOSES, { ...window, window_end_inclusive: true })).toBe('open');
    expect(at(OPENS, { ...window, window_start_inclusive: false })).toBe(
      'not_yet_open',
    );
    expect(at(NOW, { ...window, status: 'draft' })).toBe('not_published');
    // A school timezone change never moves a canonical boundary.
    expect(
      policy.registrationWindowState(window, CLOSES, 'Africa/Lagos').state,
    ).toBe('closed');
    expect(policy.registrationWindowState(window, NOW, 'Not/AZone').state).toBe(
      'invalid_timezone',
    );
  });

  it('BP-BLUEPRINT-0561-AC-001 Payment flag or diagnosis cannot be attached to a registration', () => {
    const configured = { configured: true };
    expect(
      policy.registrationTransitionAllowed('pending', 'approved', configured)
        .allowed,
    ).toBe(true);
    expect(
      policy.registrationTransitionAllowed('registered', 'approved', configured)
        .allowed,
    ).toBe(true);
    expect(
      policy.registrationTransitionAllowed('pending', 'approved', null).reason,
    ).toBe('POLICY_MISSING');
    // Registration states carry no finance or clinical meaning.
    for (const to of ['paid', 'settled', 'diagnosed', 'attended']) {
      expect(
        policy.registrationTransitionAllowed('pending', to, configured).allowed,
      ).toBe(false);
    }
    expect(
      policy.registrationTransitionAllowed('denied', 'approved', configured)
        .allowed,
    ).toBe(false);
    // A slip has no settlement effect, whatever payment field accompanies it.
    const slip = policy.slipIssuable(
      {
        id: 'r1',
        status: 'approved',
        student_id: 's1',
        payment_flag: true,
      } as never,
      { registration_id: 'r1', student_id: 's1' },
    );
    expect(slip).toMatchObject({ allowed: true, settlement_effect: 'none' });
  });

  it('BP-BLUEPRINT-0562-AC-001 Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved', () => {
    const existing = [
      {
        intent_id: 'i1',
        registration_id: 'r1',
        attempt_kind: 'supplementary',
        attempt_no: 2,
      },
    ];
    const request = {
      intent_id: 'i1',
      registration_id: 'r1',
      registration_status: 'approved',
      attempt_kind: 'supplementary',
    };
    expect(policy.attemptIdentity(request, existing)).toEqual({
      outcome: 'replay',
      attempt_no: 2,
    });
    expect(
      policy.attemptIdentity({ ...request, intent_id: 'i2' }, existing),
    ).toEqual({ outcome: 'new_attempt', attempt_no: 3 });
    expect(
      policy.attemptIdentity({ ...request, attempt_kind: 'retake' }, existing)
        .outcome,
    ).toBe('intent_conflict');
    expect(
      policy.attemptIdentity(
        { ...request, intent_id: 'i3', registration_status: 'pending' },
        existing,
      ).outcome,
    ).toBe('denied');
    expect(
      policy.attemptIdentity(
        { ...request, intent_id: 'i4', attempt_kind: 'corrected' },
        existing,
      ),
    ).toEqual({ outcome: 'denied', reason: 'UNKNOWN_ATTEMPT_KIND' });
  });

  it('BP-BLUEPRINT-0563-AC-001 Mismatched offering scope or interval is rejected before publication; later reference changes revalidate', () => {
    const entry = {
      course_offering_id: 'o1',
      exam_date: '2026-11-20',
      start_time: '09:00',
      end_time: '11:00',
      school_timezone: TZ,
      calendar_id: 'gregorian',
      start_instant: localWallTimeToInstant('2026-11-20', '09:00', TZ),
      end_instant: localWallTimeToInstant('2026-11-20', '11:00', TZ),
    };
    const offering = {
      id: 'o1',
      in_period_scope: true,
      current_timezone: TZ,
      duration_minutes: 120,
    };
    expect(policy.timetableConsistent(entry, offering).allowed).toBe(true);
    expect(
      policy.timetableConsistent(entry, { ...offering, id: 'o2' }).reason,
    ).toBe('OFFERING_MISMATCH');
    expect(
      policy.timetableConsistent(entry, { ...offering, in_period_scope: false })
        .reason,
    ).toBe('OFFERING_SCOPE_MISMATCH');
    expect(
      policy.timetableConsistent(entry, { ...offering, duration_minutes: 90 })
        .reason,
    ).toBe('DURATION_MISMATCH');
    expect(
      policy.timetableConsistent(
        {
          ...entry,
          end_instant: new Date(entry.end_instant.getTime() + 60_000),
        },
        offering,
      ).reason,
    ).toBe('INTERVAL_INCONSISTENT');
    expect(
      policy.timetableConsistent(
        { ...entry, start_time: '11:00', end_time: '09:00' },
        offering,
      ).reason,
    ).toBe('INTERVAL_INVALID');
    // Timezone changed after drafting: the stale reference revalidates and denies.
    expect(
      policy.timetableConsistent(entry, {
        ...offering,
        current_timezone: 'Africa/Nairobi',
      }).reason,
    ).toBe('STALE_REFERENCE');
  });

  it('BP-BLUEPRINT-0564-AC-001 Two legitimate components publish; an accidental replay is deduplicated', () => {
    const first = {
      intent_id: 'i1',
      exam_period_id: 'p1',
      course_offering_id: 'o1',
      component_key: 'theory',
    };
    const second = { ...first, intent_id: 'i2', component_key: 'practical' };
    expect(policy.componentIdentity(first, []).outcome).toBe('new');
    expect(policy.componentIdentity(second, [first]).outcome).toBe('new');
    expect(policy.componentIdentity(first, [first, second]).outcome).toBe(
      'replay',
    );
    expect(
      policy.componentIdentity({ ...first, intent_id: 'i3' }, [first]).outcome,
    ).toBe('duplicate');
    expect(
      policy.componentIdentity({ ...second, intent_id: 'i1' }, [first]).outcome,
    ).toBe('intent_conflict');
  });

  it('BP-BLUEPRINT-0565-AC-001 Venue without current safety and accessibility approval is unschedulable', () => {
    const venue = { is_active: true, capacity: 120, evidence: allEvidence() };
    expect(policy.venueSchedulable(venue, NOW).allowed).toBe(true);
    const noSafety = {
      ...venue,
      evidence: allEvidence().filter(
        (e) => e.evidence_kind !== 'safety_inspection',
      ),
    };
    expect(policy.venueSchedulable(noSafety, NOW)).toMatchObject({
      allowed: false,
      missing: ['safety_inspection'],
    });
    const withdrawn = {
      ...venue,
      evidence: allEvidence().map((e) =>
        e.evidence_kind === 'accessibility' ? { ...e, withdrawn_at: NOW } : e,
      ),
    };
    expect(policy.venueSchedulable(withdrawn, NOW).missing).toEqual([
      'accessibility',
    ]);
    const expiresMidSession = {
      ...venue,
      session_start: NOW,
      session_end: new Date(NOW.getTime() + 2 * DAY),
    };
    expect(policy.venueSchedulable(expiresMidSession, NOW).allowed).toBe(false);
    // Nominal capacity never overrides missing safety evidence.
    expect(
      policy.venueSchedulable({ ...noSafety, capacity: 10_000 }, NOW).allowed,
    ).toBe(false);
    expect(
      policy.venueSchedulable({ ...venue, capacity: null }, NOW).reason,
    ).toBe('VENUE_NOT_ADMITTED');
  });

  it('BP-BLUEPRINT-0566-AC-001 Racing seat allocation with matching counts cannot duplicate or over-seat', () => {
    const held = [
      {
        timetable_id: 't1',
        registration_id: 'r1',
        seat_number: 1,
        intent_id: 'a',
      },
    ];
    const seat = {
      timetable_id: 't1',
      registration_id: 'r2',
      seat_number: 2,
      intent_id: 'b',
      capacity: 2,
    };
    expect(policy.seatReservationAllowed(seat, held).allowed).toBe(true);
    // Racing writer: same count (1 held) but the seat overlaps.
    expect(
      policy.seatReservationAllowed({ ...seat, seat_number: 1 }, held).reason,
    ).toBe('SEAT_TAKEN');
    // Same learner, other seat: duplicate seating refused.
    expect(
      policy.seatReservationAllowed({ ...seat, registration_id: 'r1' }, held)
        .reason,
    ).toBe('CANDIDATE_ALREADY_SEATED');
    expect(
      policy.seatReservationAllowed({ ...seat, seat_number: 3 }, held).reason,
    ).toBe('SEAT_OUTSIDE_CAPACITY');
    const full = [
      ...held,
      {
        timetable_id: 't1',
        registration_id: 'r3',
        seat_number: 2,
        intent_id: 'c',
      },
    ];
    expect(
      policy.seatReservationAllowed(
        { ...seat, registration_id: 'r4', seat_number: 2, intent_id: 'd' },
        full,
      ).allowed,
    ).toBe(false);
    expect(
      policy.seatReservationAllowed({ ...seat, ...held[0], capacity: 2 }, held),
    ).toMatchObject({ allowed: true, replay: true });
    expect(
      policy.seatReservationAllowed({ ...seat, intent_id: 'a' }, held).reason,
    ).toBe('IDEMPOTENCY_CONFLICT');
  });

  it('BP-BLUEPRINT-0567-AC-001 Invigilator replacement follows the lifecycle with expired authority refused', () => {
    const authority = {
      staff_authority_current: true,
      expected_version: 2,
      current_version: 2,
      policy_configured: true,
      acknowledgment_required: true,
      acknowledged: true,
    };
    expect(
      policy.invigilatorTransitionAllowed('offered', 'assigned', authority)
        .allowed,
    ).toBe(true);
    expect(
      policy.invigilatorTransitionAllowed('assigned', 'replaced', authority)
        .allowed,
    ).toBe(true);
    expect(
      policy.invigilatorTransitionAllowed('assigned', 'replaced', {
        ...authority,
        staff_authority_current: false,
      }).reason,
    ).toBe('AUTHORITY_EXPIRED');
    expect(
      policy.invigilatorTransitionAllowed('assigned', 'replaced', {
        ...authority,
        acknowledged: false,
      }).reason,
    ).toBe('ACKNOWLEDGMENT_MISSING');
    expect(
      policy.invigilatorTransitionAllowed('assigned', 'replaced', {
        ...authority,
        policy_configured: false,
      }).reason,
    ).toBe('POLICY_MISSING');
    expect(
      policy.invigilatorTransitionAllowed('assigned', 'confirmed', {
        ...authority,
        expected_version: 1,
      }).reason,
    ).toBe('VERSION_CONFLICT');
    expect(
      policy.invigilatorTransitionAllowed('replaced', 'replaced', authority)
        .allowed,
    ).toBe(false);
    expect(
      policy.invigilatorTransitionAllowed('declined', 'confirmed', authority)
        .allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0568-AC-001 Rollback before commit leaves nothing visible; outage after commit never republishes', () => {
    expect(
      policy.publicationOutcome(
        { committed: false },
        { status: 'not_attempted' },
      ),
    ).toEqual({
      publication: 'none',
      dispatchable: false,
      delivery: 'none',
      republish: false,
      notification_proves_publication: false,
    });
    const committed = { committed: true, version_id: 'v1' };
    expect(
      policy.publicationOutcome(committed, { status: 'outage' }),
    ).toMatchObject({
      publication: 'authoritative',
      delivery: 'pending',
      republish: false,
    });
    expect(
      policy.publicationOutcome(committed, { status: 'response_lost' })
        .delivery,
    ).toBe('indeterminate');
    expect(
      policy.publicationOutcome(committed, { status: 'delivered' })
        .notification_proves_publication,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0568-FRESH019-AC-001 Fresh rollback-and-outage check on the immutable publication (second proof)', () => {
    // Retry after a committed publication is a replay of the same version.
    const replay = { committed: true, version_id: 'v1', replay: true };
    for (const status of ['outage', 'failed', 'response_lost'] as const) {
      const outcome = policy.publicationOutcome(replay, { status });
      expect(outcome.publication).toBe('authoritative');
      expect(outcome.republish).toBe(false);
      expect(['pending', 'indeterminate']).toContain(outcome.delivery);
    }
    // A commit claim without a version id is treated as not committed.
    expect(
      policy.publicationOutcome(
        { committed: true, version_id: null },
        {
          status: 'delivered',
        },
      ).publication,
    ).toBe('none');
  });

  it('BP-BLUEPRINT-0569-AC-001 Exam card requires current approval; arrangements request is not approval; waiver registers without settlement', () => {
    const recipient = { registration_id: 'r1', student_id: 's1' };
    expect(
      policy.slipIssuable(
        { id: 'r1', status: 'approved', student_id: 's1' },
        recipient,
      ),
    ).toEqual({
      allowed: true,
      reason: 'SLIP_ISSUABLE',
      settlement_effect: 'none',
      proves_payment: false,
    });
    // Arrangements requested but the registration is still under review.
    expect(
      policy.slipIssuable(
        { id: 'r1', status: 'pending', student_id: 's1' },
        recipient,
      ).reason,
    ).toBe('REGISTRATION_NOT_APPROVED');
    expect(
      policy.slipIssuable(
        { id: 'r1', status: 'cancelled', student_id: 's1' },
        recipient,
      ).allowed,
    ).toBe(false);
    expect(
      policy.slipIssuable(
        { id: 'r1', status: 'approved', student_id: 's1' },
        {
          ...recipient,
          student_id: 's2',
        },
      ).reason,
    ).toBe('NOT_AUTHORISED');
    // Waiver: the slip is issued without any settlement effect.
    const waived = policy.slipIssuable(
      {
        id: 'r1',
        status: 'approved',
        student_id: 's1',
        fee_waiver: 'w1',
      } as never,
      recipient,
    );
    expect(waived.settlement_effect).toBe('none');
    expect(waived.proves_payment).toBe(false);
    // A request alone projects no accommodation.
    expect(
      policy.accommodationProjection(
        { seat: { registration_id: 'r1', seat_number: 3 }, latest: undefined },
        { kind: 'invigilator', capability: true },
      )?.operational_adjustments,
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0570-AC-001 Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal', () => {
    for (const rule of ['attendance_75_percent', 'debt_bar', 'good_standing']) {
      expect(policy.restrictionAllowed({ rule_refs: [rule] }).reason).toBe(
        'IMPLICIT_RULE_DENIED',
      );
    }
    expect(policy.restrictionAllowed(null).reason).toBe('POLICY_MISSING');
    const restriction = {
      scope: 'exam_sitting_only',
      notice_text: 'Notice',
      approval_ref: 'board-7',
    };
    expect(
      policy.restrictionAllowed({
        rule_refs: ['attendance_decision'],
        restriction,
      }),
    ).toEqual({
      allowed: true,
      reason: 'RESTRICTION_ALLOWED',
      appeal_path: 'under_appeal',
    });
    expect(
      policy.restrictionAllowed({
        rule_refs: [],
        restriction: { ...restriction, notice_text: ' ' },
      }).reason,
    ).toBe('NOTICE_MISSING');
    expect(
      policy.restrictionAllowed({
        rule_refs: [],
        restriction: { ...restriction, approval_ref: null },
      }).reason,
    ).toBe('APPROVAL_MISSING');
    expect(
      policy.restrictionAllowed({
        rule_refs: [],
        restriction: { ...restriction, scope: 'all_services' },
      }).reason,
    ).toBe('SCOPE_NOT_LEAST_IMPACT');
  });

  it('BP-BLUEPRINT-0571-AC-001 Deterministic allocation proposal is not authority; plans publish only after human review', () => {
    const inputs = {
      capacity: 3,
      candidateIds: ['r1', 'r2'],
      staffIds: ['s1'],
    };
    const digest = seatPlanDigest(inputs, 1);
    const proposal = {
      status: 'proposed',
      input_digest: digest,
      current_digest: digest,
      inputs,
      invigilators_required: 1,
    };
    const human = { kind: 'human' as const, authorised: true };
    expect(policy.planPublishable(proposal, human)).toEqual({
      allowed: true,
      reason: 'PLAN_PUBLISHABLE',
      proposal_confers_authority: false,
    });
    expect(
      policy.planPublishable(proposal, { kind: 'planner', authorised: true })
        .reason,
    ).toBe('HUMAN_REVIEW_REQUIRED');
    expect(policy.planPublishable(proposal, null).allowed).toBe(false);
    expect(
      policy.planPublishable(proposal, { ...human, authorised: false }).reason,
    ).toBe('NOT_AUTHORISED');
    expect(
      policy.planPublishable({ ...proposal, current_digest: 'changed' }, human)
        .reason,
    ).toBe('STALE_REFERENCE');
    expect(
      policy.planPublishable({ ...proposal, status: 'published' }, human)
        .reason,
    ).toBe('STATE_CONFLICT');
    const over = { ...inputs, capacity: 1 };
    const overDigest = seatPlanDigest(over, 1);
    expect(
      policy.planPublishable(
        {
          ...proposal,
          inputs: over,
          input_digest: overDigest,
          current_digest: overDigest,
        },
        human,
      ).allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0572-AC-001 Paper custody is not proof of digital assessment; each mode needs its own evidence', () => {
    const paper = { exam_mode: 'written', ...refs };
    expect(policy.modeCustodyComplete('written', [paper]).allowed).toBe(true);
    for (const mode of [
      'digital',
      'take_home',
      'oral',
      'practical',
      'competency',
    ]) {
      expect(policy.modeCustodyComplete(mode, [paper])).toMatchObject({
        allowed: false,
        reason: 'POLICY_MISSING',
      });
    }
    const partial = {
      exam_mode: 'digital',
      ...refs,
      submission_receipt_ref: '',
    };
    expect(
      policy.modeCustodyComplete('digital', [paper, partial]).missing,
    ).toEqual(['submission_receipt_ref']);
    expect(
      policy.modeCustodyComplete('digital', [
        paper,
        { exam_mode: 'digital', ...refs },
      ]).allowed,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0573-AC-001 Unmoderated mark does not publish and no retake is scheduled automatically', () => {
    const ok = {
      policy: grading,
      hasModeration: true,
      hasBoard: true,
      isLatestMark: true,
    };
    expect(policy.resultPublishable(ok)).toEqual({
      allowed: true,
      reason: 'RESULT_PUBLISHABLE',
      schedules_retake: false,
    });
    const unmoderated = policy.resultPublishable({
      ...ok,
      hasModeration: false,
    });
    expect(unmoderated.allowed).toBe(false);
    expect(unmoderated.reason).toContain('NOT_MODERATED');
    expect(unmoderated.schedules_retake).toBe(false);
    expect(policy.resultPublishable({ ...ok, hasBoard: false }).allowed).toBe(
      false,
    );
    expect(policy.resultPublishable({ ...ok, policy: null }).reason).toBe(
      'POLICY_MISSING',
    );
    expect(
      policy.resultPublishable({ ...ok, reviewerConflicted: true }).reason,
    ).toBe('REVIEWER_CONFLICT');
    expect(
      policy.resultPublishable({ ...ok, isLatestMark: false }).reason,
    ).toBe('STATE_CONFLICT');
  });

  it('BP-BLUEPRINT-0574-AC-001 Integrity suspicion is not a finding and incident evidence stays out of ordinary results', () => {
    const ordinary = policy.integrityVisibility({
      kind: 'ordinary_result_viewer',
    });
    expect(ordinary.incident_fields).toEqual([]);
    expect(ordinary.in_ordinary_results).toBe(false);
    expect(
      policy.integrityVisibility({ kind: 'learner' }).incident_fields,
    ).toEqual([]);
    expect(policy.integrityVisibility(null).evidence_visible).toBe(false);
    const officer = policy.integrityVisibility({ kind: 'integrity_officer' });
    expect(officer.incident_fields).not.toContain('evidence_ref');
    expect(officer.incident_fields).not.toContain('custodian');
    expect(officer.evidence_visible).toBe(false);
    expect(officer.status_for('suspicion')).toBe('suspected');
    expect(officer.status_for('seat_substitution')).toBe('denied');
  });

  it('BP-BLUEPRINT-0575-AC-001 Invigilator receives only operational accommodation fields', () => {
    const decision = {
      seat: { registration_id: 'r1', seat_number: 4 },
      latest: {
        decision_status: 'approved',
        operational_adjustments: ['extra_time', 'diagnosis:dyslexia'],
        decision_version: 2,
      },
    };
    const projected = policy.accommodationProjection(decision, {
      kind: 'invigilator',
      capability: true,
    });
    expect(projected).toEqual({
      registration_id: 'r1',
      seat_number: 4,
      status: 'approved',
      operational_adjustments: ['extra_time'],
      decision_version: 2,
    });
    expect(
      policy.accommodationProjection(decision, {
        kind: 'exam_office',
        capability: true,
      }),
    ).toBeNull();
    expect(
      policy.accommodationProjection(decision, {
        kind: 'invigilator',
        capability: false,
      }),
    ).toBeNull();
    expect(
      policy.accommodationProjection(
        {
          ...decision,
          latest: { ...decision.latest, decision_status: 'withdrawn' },
        },
        { kind: 'scheduler', capability: true },
      )?.operational_adjustments,
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0576-AC-001 Small-cohort grade distributions are suppressed consistently across report and export', () => {
    const rule = { min_cohort_size: 5 };
    const report = [3, 5, 12].map((count) =>
      policy.distributionSuppressed({ count }, rule),
    );
    const exported = [3, 5, 12].map((count) =>
      policy.distributionSuppressed({ count }, rule),
    );
    expect(report).toEqual(exported);
    expect(report).toEqual([
      { refused: false, suppressed: true, value: null },
      { refused: false, suppressed: false, value: 5 },
      { refused: false, suppressed: false, value: 12 },
    ]);
    expect(policy.distributionSuppressed({ count: 50 }, null)).toEqual({
      refused: true,
      suppressed: true,
      value: null,
    });
    expect(
      policy.distributionSuppressed({ count: 50 }, { min_cohort_size: 0 })
        .refused,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0577-AC-001 Uncached first load offline and replay after revocation show explicit connected or denied paths', () => {
    const session = {
      principal_id: 'u1',
      tenant_id: 't1',
      now: NOW,
      online: false,
    };
    const view = {
      view_key: 'exam_timetable',
      cached: true,
      principal_id: 'u1',
      tenant_id: 't1',
      expires_at: new Date(NOW.getTime() + 60_000),
    };
    expect(policy.cachedViewAllowed(view, session)).toEqual({
      outcome: 'serve_cached',
      allowed: true,
    });
    expect(
      policy.cachedViewAllowed({ ...view, cached: false }, session).outcome,
    ).toBe('connected_path');
    expect(
      policy.cachedViewAllowed(view, { ...session, ended_by: 'revocation' })
        .outcome,
    ).toBe('denied_purge');
    expect(
      policy.cachedViewAllowed(view, { ...session, principal_id: 'u2' })
        .outcome,
    ).toBe('denied_purge');
    expect(
      policy.cachedViewAllowed({ ...view, expires_at: NOW }, session).allowed,
    ).toBe(false);
    expect(
      policy.cachedViewAllowed(
        { ...view, view_key: 'registration_decisions' },
        session,
      ).outcome,
    ).toBe('connected_only');
  });

  it('BP-BLUEPRINT-0578-AC-001 Concurrent adverse changes have exact expected refusals and recoveries', () => {
    const full = policy.REQUIRED_ADVERSE_CASES.map((id) => suiteEntry(id));
    expect(policy.adverseCasesComplete(full)).toMatchObject({
      complete: true,
      activation_allowed: true,
    });
    const withBlocked = full.map((e) =>
      e.case_id === 'offer_expired_or_corrected'
        ? { ...e, status: 'blocked' as const }
        : e,
    );
    expect(policy.adverseCasesComplete(withBlocked)).toMatchObject({
      activation_allowed: false,
      blocked: ['offer_expired_or_corrected'],
    });
    expect(policy.adverseCasesComplete(full.slice(1)).missing).toEqual([
      'applicant_identity_duplicate_or_swap',
    ]);
    // An admission number, card or rendered transcript is never acceptance proof.
    for (const kind of [
      'admission_number',
      'exam_card',
      'rendered_transcript',
    ]) {
      const cardOnly = full.map((e) =>
        e.case_id === 'result_supersession' ? { ...e, evidence_kind: kind } : e,
      );
      expect(policy.adverseCasesComplete(cardOnly).unproven).toEqual([
        'result_supersession',
      ]);
    }
    const noOutcome = full.map((e) =>
      e.case_id === 'seat_race' ? { ...e, expected_outcome: null } : e,
    );
    expect(policy.adverseCasesComplete(noOutcome).activation_allowed).toBe(
      false,
    );
  });
});
