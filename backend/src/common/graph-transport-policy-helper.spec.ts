// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  CAPACITY_EVIDENCE_KIND,
  TRANSPORT_CAPABILITIES,
  TRANSPORT_COPY,
  TRANSPORT_REFUSALS,
  VEHICLE_RECORDS_LABEL,
  classifyIncident,
  containsAssuranceClaim,
  deriveCustodyState,
  evaluateAlighting,
  evaluateAssignment,
  evaluateAssignmentEnd,
  evaluateCapacity,
  evaluateHandoverResolution,
  evaluateIncidentEscalation,
  evaluateOutage,
  evaluateVehicleRecords,
  findForbiddenFields,
  formatRecordedProgress,
  isAuthorityCurrent,
  nextRouteVersion,
  parseEvidencePolicy,
  projectAssignmentView,
  projectDraftRoute,
  projectPublishedRoute,
  reconcileBoardingCapture,
  summariseHeadcount,
  tripRouteVersion,
  type HandoverAuthority,
  type VehicleRecordsVerdict,
} from './graph-transport-policy-helper';

const NOW = new Date('2026-10-12T07:30:00.000Z');
const day = (offset: number) =>
  new Date(NOW.getTime() + offset * 24 * 60 * 60 * 1000);

const authority = (
  recipientRef: string,
  overrides: Partial<HandoverAuthority> = {},
): HandoverAuthority => ({
  recipientRef,
  validFrom: day(-30),
  validTo: day(30),
  revokedAt: null,
  ...overrides,
});

const policy = { requiredKinds: ['insurance', 'inspection'] };
const completeEvidence = [
  { kind: 'capacity', expiresAt: day(90), reference: 'plate-capacity-30' },
  { kind: 'insurance', expiresAt: day(60), reference: 'policy-7781' },
  { kind: 'inspection', expiresAt: day(45), reference: 'insp-2026-09' },
];
const completeRecords = (): VehicleRecordsVerdict =>
  evaluateVehicleRecords({
    capacity: 30,
    evidence: completeEvidence,
    policy,
    now: NOW,
  });

describe('BPA-TRANSPORT D2', () => {
  it('BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible', () => {
    const authorities = [authority('guardian-1')];

    // A boarded child and a stored phone number are not authority to release.
    const phoneOnly = evaluateAlighting({
      state: 'boarded',
      outcome: 'confirmed',
      recipient: {
        ref: null,
        verificationRef: null,
        phoneNumber: '+254700000001',
      },
      authorities,
      now: NOW,
    });
    expect(phoneOnly).toEqual({
      outcome: 'refused',
      reason: 'handover_unverified',
    });
    // A phone number is ignored even when a verification reference rides along.
    expect(
      evaluateAlighting({
        state: 'boarded',
        outcome: 'confirmed',
        recipient: {
          ref: null,
          verificationRef: 'id-check-1',
          phoneNumber: '+254700000001',
        },
        authorities,
        now: NOW,
      }),
    ).toEqual({ outcome: 'refused', reason: 'handover_unverified' });

    // The verified recipient on the current authority releases the learner.
    const verified = evaluateAlighting({
      state: 'boarded',
      outcome: 'confirmed',
      recipient: { ref: 'guardian-1', verificationRef: 'id-check-77' },
      authorities,
      now: NOW,
    });
    expect(verified).toEqual({ outcome: 'alight', custodyChange: true });

    // Replay after a lost response: the transition already exists, no second one.
    expect(
      evaluateAlighting({
        state: 'alighted',
        outcome: 'confirmed',
        recipient: { ref: 'guardian-1', verificationRef: 'id-check-77' },
        authorities,
        now: NOW,
      }),
    ).toEqual({ outcome: 'duplicate' });

    // An unconfirmable handover is recorded as uncertain and is no custody change.
    const uncertain = evaluateAlighting({
      state: 'boarded',
      outcome: 'uncertain',
      recipient: { ref: null, verificationRef: null },
      authorities,
      now: NOW,
    });
    expect(uncertain).toEqual({ outcome: 'uncertain', custodyChange: false });

    // Neither a retry nor a sync (a confirmed attempt on an uncertain learner)
    // clears it; only a named human resolution does.
    expect(
      evaluateAlighting({
        state: 'uncertain',
        outcome: 'confirmed',
        recipient: { ref: 'guardian-1', verificationRef: 'id-check-77' },
        authorities,
        now: NOW,
      }),
    ).toEqual({ outcome: 'refused', reason: 'handover_uncertain_open' });
    expect(
      deriveCustodyState({
        assigned: true,
        events: [{ kind: 'boarded' }, { kind: 'uncertain' }],
      }),
    ).toBe('uncertain');

    // Fail-conservative: should a release and an uncertain report ever coexist
    // (two devices that synced at the same moment), the unresolved uncertain
    // handover wins - it can neither be read as safely handed over nor dropped
    // out of the uncertain count - and only a resolution clears it.
    const coexisting = [
      { kind: 'boarded' as const },
      { kind: 'alighted' as const },
      { kind: 'uncertain' as const },
    ];
    expect(deriveCustodyState({ assigned: true, events: coexisting })).toBe(
      'uncertain',
    );
    expect(
      deriveCustodyState({
        assigned: true,
        events: [...coexisting, { kind: 'uncertain_resolved' as const }],
      }),
    ).toBe('alighted');
  });

  it('BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent', () => {
    const base = {
      actor: { kind: 'officer' as const },
      consentRef: 'consent-2026-10',
      routePublished: true,
      alreadyAssigned: false,
      vehicleRecords: completeRecords(),
    };

    // One free seat: the first claim wins, the next sees a full vehicle.
    const first = evaluateAssignment({
      ...base,
      capacity: { capacity: 30, seatsInUse: 29 },
    });
    expect(first).toEqual({ outcome: 'assign', seatsRemaining: 0 });
    const second = evaluateAssignment({
      ...base,
      capacity: { capacity: 30, seatsInUse: 30 },
    });
    expect(second).toEqual({ outcome: 'refused', reason: 'capacity_exceeded' });
    expect(TRANSPORT_REFUSALS.capacity_exceeded.status).toBe(409);

    // A guardian without custody, without consent, or while the guardian path
    // is not enabled, cannot create an assignment.
    const guardian = (
      pathEnabled: boolean,
      custodyVerified: boolean,
      consentRef: string | null,
    ) =>
      evaluateAssignment({
        ...base,
        actor: { kind: 'guardian', pathEnabled, custodyVerified },
        consentRef,
        capacity: { capacity: 30, seatsInUse: 3 },
      });
    expect(guardian(true, false, 'consent-1')).toEqual({
      outcome: 'refused',
      reason: 'consent_required',
    });
    expect(guardian(true, true, null)).toEqual({
      outcome: 'refused',
      reason: 'consent_required',
    });
    expect(guardian(false, true, 'consent-1')).toEqual({
      outcome: 'refused',
      reason: 'consent_required',
    });
    expect(guardian(true, true, 'consent-1')).toEqual({
      outcome: 'assign',
      seatsRemaining: 26,
    });
    expect(TRANSPORT_REFUSALS.consent_required.status).toBe(403);

    // A replay is answered only AFTER authorization: a guardian without
    // custody, without consent, or while the path is disabled who names a
    // learner that already holds a seat is refused exactly as for any other
    // learner, and never receives the assignment back (FR-004).
    const guardianReplay = (
      pathEnabled: boolean,
      custodyVerified: boolean,
      consentRef: string | null,
    ) =>
      evaluateAssignment({
        ...base,
        actor: { kind: 'guardian', pathEnabled, custodyVerified },
        consentRef,
        alreadyAssigned: true,
        capacity: { capacity: 30, seatsInUse: 3 },
      });
    for (const unauthorized of [
      guardianReplay(true, false, 'consent-1'),
      guardianReplay(false, true, 'consent-1'),
      guardianReplay(true, true, null),
      guardianReplay(false, false, null),
    ]) {
      expect(unauthorized).toEqual({
        outcome: 'refused',
        reason: 'consent_required',
      });
    }
    expect(guardianReplay(true, true, 'consent-1')).toEqual({
      outcome: 'already_assigned',
    });
    expect(
      evaluateAssignment({
        ...base,
        actor: { kind: 'other' },
        alreadyAssigned: true,
        capacity: { capacity: 30, seatsInUse: 3 },
      }),
    ).toEqual({ outcome: 'refused', reason: 'actor_not_authorized' });
    expect(
      evaluateAssignment({
        ...base,
        alreadyAssigned: true,
        consentRef: null,
        capacity: { capacity: 30, seatsInUse: 3 },
      }),
    ).toEqual({ outcome: 'refused', reason: 'consent_required' });

    // Ending a seat is idempotent and is refused while the learner is on board,
    // so the current assignment FR-007 requires holds for the whole custody
    // window; a learner who never boarded or has been handed over can be ended.
    expect(
      evaluateAssignmentEnd({ status: 'assigned', state: 'assigned' }),
    ).toEqual({ outcome: 'end' });
    expect(
      evaluateAssignmentEnd({ status: 'assigned', state: 'alighted' }),
    ).toEqual({ outcome: 'end' });
    for (const state of ['boarded', 'uncertain'] as const) {
      expect(evaluateAssignmentEnd({ status: 'assigned', state })).toEqual({
        outcome: 'refused',
        reason: 'custody_open',
      });
    }
    for (const status of ['ended', 'cancelled']) {
      expect(evaluateAssignmentEnd({ status, state: 'boarded' })).toEqual({
        outcome: 'already_ended',
      });
    }
    expect(TRANSPORT_REFUSALS.custody_open).toEqual({
      status: 409,
      code: 'TRANSPORT.CUSTODY.OPEN',
      workingLabel: 'TRANSPORT_CUSTODY_OPEN',
    });

    // An officer needs the recorded consent reference too; other actors nothing.
    expect(
      evaluateAssignment({
        ...base,
        consentRef: '  ',
        capacity: { capacity: 30, seatsInUse: 3 },
      }),
    ).toEqual({ outcome: 'refused', reason: 'consent_required' });
    expect(
      evaluateAssignment({
        ...base,
        actor: { kind: 'other' },
        capacity: { capacity: 30, seatsInUse: 3 },
      }),
    ).toEqual({ outcome: 'refused', reason: 'actor_not_authorized' });

    // The caller only ever receives the one assignment, never another learner.
    const view = projectAssignmentView({
      id: 'a-1',
      trip_id: 't-1',
      student_id: 's-1',
      status: 'assigned',
      consent_ref: 'consent-2026-10',
      organization_id: 'org-1',
      tenant_id: 'tenant-1',
      created_by: 'u-9',
    });
    expect(Object.keys(view).sort()).toEqual([
      'id',
      'status',
      'studentId',
      'tripId',
    ]);
  });

  it('BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile', () => {
    const authorities = [authority('guardian-1')];

    // An assignment alone is not boarding.
    expect(deriveCustodyState({ assigned: true, events: [] })).toBe('assigned');
    expect(deriveCustodyState({ assigned: true, events: [] })).not.toBe(
      'boarded',
    );

    // Trip B scan for a learner assigned to trip A: refused as wrong trip.
    expect(
      reconcileBoardingCapture({
        state: 'unassigned',
        authorities,
        now: NOW,
      }),
    ).toEqual({
      outcome: 'refused',
      reason: 'wrong_trip',
      headcountPromptRequired: true,
    });

    // The right trip: recorded once, then the duplicate returns the record.
    expect(
      reconcileBoardingCapture({
        state: 'assigned',
        authorities,
        now: NOW,
      }),
    ).toEqual({ outcome: 'record', headcountPromptRequired: true });
    expect(
      reconcileBoardingCapture({
        state: 'boarded',
        authorities,
        now: NOW,
      }),
    ).toEqual({ outcome: 'duplicate', headcountPromptRequired: true });

    // Stale pickup authority is refused; so is a learner with none recorded.
    const stale = [authority('guardian-2', { validTo: day(-1) })];
    expect(
      reconcileBoardingCapture({
        state: 'assigned',
        authorities: stale,
        now: NOW,
      }),
    ).toEqual({
      outcome: 'refused',
      reason: 'stale_authority',
      headcountPromptRequired: true,
    });
    expect(
      reconcileBoardingCapture({
        state: 'assigned',
        authorities: [],
        now: NOW,
      }),
    ).toMatchObject({ outcome: 'refused', reason: 'stale_authority' });

    // A missing app capture is never the physical headcount.
    const partial = summariseHeadcount({ assigned: 12, recorded: 11 });
    expect(partial).toEqual({
      progressText: '11 of 12 learners recorded',
      physicalHeadcountRequired: true,
      allAboardClaim: false,
    });
    expect(summariseHeadcount({ assigned: 12, recorded: 12 })).toMatchObject({
      progressText: '12 of 12 learners recorded',
      physicalHeadcountRequired: true,
      allAboardClaim: false,
    });
    expect(TRANSPORT_COPY.headcountPrompt).toMatch(/headcount/i);
    expect(TRANSPORT_REFUSALS.wrong_trip.status).toBe(409);
    expect(TRANSPORT_REFUSALS.stale_authority.status).toBe(409);
  });

  it('BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure', () => {
    const authorities = [authority('guardian-1')];

    // Board and alight each change custody exactly once against the current
    // assignment and authority; replays create no second change.
    const events: Array<{ kind: 'boarded' | 'alighted' }> = [];
    const board = () => {
      const verdict = reconcileBoardingCapture({
        state: deriveCustodyState({ assigned: true, events }),
        authorities,
        now: NOW,
      });
      if (verdict.outcome === 'record') events.push({ kind: 'boarded' });
      return verdict;
    };
    const alight = () => {
      const verdict = evaluateAlighting({
        state: deriveCustodyState({ assigned: true, events }),
        outcome: 'confirmed',
        recipient: { ref: 'guardian-1', verificationRef: 'id-check-1' },
        authorities,
        now: NOW,
      });
      if (verdict.outcome === 'alight') events.push({ kind: 'alighted' });
      return verdict;
    };
    expect(board().outcome).toBe('record');
    expect(board().outcome).toBe('duplicate');
    expect(alight().outcome).toBe('alight');
    expect(alight().outcome).toBe('duplicate');
    expect(events).toEqual([{ kind: 'boarded' }, { kind: 'alighted' }]);

    // A stale or revoked permission cannot be used at the stop.
    const revoked = [authority('guardian-1', { revokedAt: day(-1) })];
    expect(isAuthorityCurrent(revoked[0], NOW)).toBe(false);
    expect(
      evaluateAlighting({
        state: 'boarded',
        outcome: 'confirmed',
        recipient: { ref: 'guardian-1', verificationRef: 'id-check-1' },
        authorities: revoked,
        now: NOW,
      }),
    ).toEqual({ outcome: 'refused', reason: 'stale_authority' });
    // An alighting for a learner never boarded, or off this trip, changes nothing.
    expect(
      evaluateAlighting({
        state: 'assigned',
        outcome: 'confirmed',
        recipient: { ref: 'guardian-1', verificationRef: 'id-check-1' },
        authorities,
        now: NOW,
      }),
    ).toEqual({ outcome: 'refused', reason: 'not_boarded' });
    expect(
      evaluateAlighting({
        state: 'unassigned',
        outcome: 'confirmed',
        recipient: { ref: 'guardian-1', verificationRef: 'id-check-1' },
        authorities,
        now: NOW,
      }),
    ).toEqual({ outcome: 'refused', reason: 'wrong_trip' });

    // During an outage the manual procedure is shown and no custody state is
    // claimed that the application cannot confirm.
    const outage = evaluateOutage({
      serverReachable: false,
      operation: 'alight',
    });
    expect(outage).toEqual({
      manualProcedureShown: true,
      recorded: false,
      displayedCustodyState: 'unconfirmed',
      pendingLocally: true,
      message: TRANSPORT_COPY.notConfirmedManual,
    });
    expect(
      evaluateOutage({ serverReachable: true, operation: 'board' }),
    ).toEqual({
      manualProcedureShown: false,
      recorded: true,
      displayedCustodyState: 'confirmed',
      pendingLocally: false,
      message: null,
    });
    expect(containsAssuranceClaim(outage.message ?? '')).toBe(false);
  });

  it('BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process', () => {
    const report = classifyIncident({
      kind: 'breakdown',
      locationPresent: true,
      stopLabel: 'Main gate',
      studentId: null,
      summary: 'Engine stopped near the main gate',
    });
    // A report, never a finding or a confirmed safety status.
    expect(report.recordKind).toBe('report');
    expect(report.isFinding).toBe(false);
    expect(report.safetyStatus).toBe('unconfirmed');
    // Ordinary recording never contacts police or any external party.
    expect(report.outboundContact).toBe('never');
    expect(report.escalationState).toBe('none');
    // Minimum location: a coarse label only, and none without permission.
    expect(report.location).toEqual({ present: true, label: 'Main gate' });
    expect(
      classifyIncident({
        kind: 'delay',
        locationPresent: false,
        stopLabel: 'Main gate',
        studentId: 's-1',
        summary: null,
      }).location,
    ).toEqual({ present: false, label: null });
    expect(findForbiddenFields(report)).toEqual([]);

    // Escalation is a separate human act by someone other than the recorder.
    expect(
      evaluateIncidentEscalation({
        actorUserId: 'driver-1',
        recordedBy: 'driver-1',
        actorIsOfficer: true,
        alreadyEscalated: false,
      }),
    ).toEqual({ outcome: 'refused', reason: 'actor_not_authorized' });
    expect(
      evaluateIncidentEscalation({
        actorUserId: 'officer-1',
        recordedBy: 'driver-1',
        actorIsOfficer: false,
        alreadyEscalated: false,
      }),
    ).toEqual({ outcome: 'refused', reason: 'actor_not_authorized' });
    expect(
      evaluateIncidentEscalation({
        actorUserId: 'officer-1',
        recordedBy: 'driver-1',
        actorIsOfficer: true,
        alreadyEscalated: false,
      }),
    ).toEqual({ outcome: 'escalate', outboundContact: 'never' });
    expect(
      evaluateIncidentEscalation({
        actorUserId: 'officer-1',
        recordedBy: 'driver-1',
        actorIsOfficer: true,
        alreadyEscalated: true,
      }),
    ).toEqual({ outcome: 'duplicate', outboundContact: 'never' });

    // Outage: the physical emergency process is shown and the report is held
    // locally as pending, not as recorded.
    expect(
      evaluateOutage({ serverReachable: false, operation: 'incident' }),
    ).toMatchObject({
      manualProcedureShown: true,
      recorded: false,
      pendingLocally: true,
    });
  });

  it('BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history', () => {
    const stops = [
      {
        order: 1,
        label: 'Main gate',
        pickupTime: '06:40',
        dropoffTime: '14:55',
        locationDescription: '12 Acacia Road, behind the chemist',
        learnerIds: ['s-1', 's-2'],
      },
      {
        order: 2,
        label: 'Market',
        pickupTime: '06:55',
        dropoffTime: '14:40',
        locationDescription: null,
        learnerIds: ['s-3'],
      },
    ];

    // A draft shows stops only: no learner, no address text, no rider enrolled.
    const draft = projectDraftRoute({ routeId: 'r-1', stops });
    expect(draft).toEqual({
      routeId: 'r-1',
      state: 'draft',
      stops: [
        {
          order: 1,
          label: 'Main gate',
          pickupTime: '06:40',
          dropoffTime: '14:55',
        },
        {
          order: 2,
          label: 'Market',
          pickupTime: '06:55',
          dropoffTime: '14:40',
        },
      ],
      learners: [],
      ridersEnrolled: 0,
    });
    expect(JSON.stringify(draft)).not.toMatch(/Acacia|s-1|s-2|s-3/);

    // Publishing exposes only the minimum current projection and a new version.
    const v1 = projectPublishedRoute({
      routeId: 'r-1',
      version: 1,
      publishedAt: NOW,
      stops,
    });
    expect(v1).toEqual({
      routeId: 'r-1',
      state: 'published',
      version: 1,
      publishedAt: NOW,
      stops: draft.stops,
    });
    expect(findForbiddenFields(v1)).toEqual([]);

    // Revising the route yields the next version; earlier trips keep theirs.
    expect(nextRouteVersion([])).toBe(1);
    expect(nextRouteVersion([1, 2, 5])).toBe(6);
    const versions = [
      { id: 'rv-1', version: 1 },
      { id: 'rv-2', version: 2 },
    ];
    expect(tripRouteVersion('rv-1', versions)).toEqual({
      id: 'rv-1',
      version: 1,
    });
    expect(tripRouteVersion('rv-2', versions)?.version).toBe(2);
    expect(tripRouteVersion(null, versions)).toBeNull();
    expect(tripRouteVersion('rv-unknown', versions)).toBeNull();
  });

  it('BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim', () => {
    const complete = completeRecords();
    expect(complete).toMatchObject({
      status: 'records_complete',
      label: VEHICLE_RECORDS_LABEL.records_complete,
      assignable: true,
      blockers: [],
    });
    expect(complete.label).toBe('records complete');

    // Stale capacity: the capacity evidence lapsed.
    const staleCapacity = evaluateVehicleRecords({
      capacity: 30,
      evidence: completeEvidence.map((item) =>
        item.kind === CAPACITY_EVIDENCE_KIND
          ? { ...item, expiresAt: day(-1) }
          : item,
      ),
      policy,
      now: NOW,
    });
    expect(staleCapacity.status).toBe('records_incomplete');
    expect(staleCapacity.label).toBe('records incomplete');
    expect(staleCapacity.blockers).toContainEqual({
      code: 'capacity_stale',
      kind: 'capacity',
    });

    // Missing school-required evidence (and an expired one) block assignment.
    const missing = evaluateVehicleRecords({
      capacity: 30,
      evidence: completeEvidence.filter((item) => item.kind !== 'inspection'),
      policy,
      now: NOW,
    });
    expect(missing.assignable).toBe(false);
    expect(missing.blockers).toContainEqual({
      code: 'evidence_missing',
      kind: 'inspection',
    });
    const expired = evaluateVehicleRecords({
      capacity: 30,
      evidence: completeEvidence.map((item) =>
        item.kind === 'insurance' ? { ...item, expiresAt: day(-3) } : item,
      ),
      policy,
      now: NOW,
    });
    expect(expired.blockers).toContainEqual({
      code: 'evidence_expired',
      kind: 'insurance',
    });

    // No policy row means no school-required list: fail closed, never default.
    const unconfigured = evaluateVehicleRecords({
      capacity: 30,
      evidence: completeEvidence,
      policy: null,
      now: NOW,
    });
    expect(unconfigured.assignable).toBe(false);
    expect(unconfigured.blockers).toContainEqual({
      code: 'policy_unconfigured',
    });

    // The verdict can never be turned into a claim that the vehicle is safe.
    for (const verdict of [complete, staleCapacity, missing, expired]) {
      expect(containsAssuranceClaim(verdict.label)).toBe(false);
    }
    expect(Object.values(VEHICLE_RECORDS_LABEL)).toEqual([
      'records complete',
      'records incomplete',
    ]);
    expect(TRANSPORT_REFUSALS.vehicle_records_incomplete.status).toBe(409);

    // A stale or invalid capacity figure also blocks a new seat.
    expect(
      evaluateAssignment({
        actor: { kind: 'officer' },
        consentRef: 'consent-1',
        routePublished: true,
        alreadyAssigned: false,
        vehicleRecords: staleCapacity,
        capacity: { capacity: 30, seatsInUse: 1 },
      }),
    ).toEqual({ outcome: 'refused', reason: 'vehicle_records_incomplete' });
  });
});

describe('graph-transport-policy-helper (policy detail)', () => {
  it('declares the independent capability vocabulary as working labels', () => {
    expect(TRANSPORT_CAPABILITIES).toEqual([
      'transport.vehicle.manage',
      'transport.route.publish',
      'transport.assignment.create',
      'transport.trip.board',
      'transport.trip.alight',
      'transport.incident.record',
      'transport.incident.escalate',
      'transport.handover.resolve',
    ]);
    expect(new Set(TRANSPORT_CAPABILITIES).size).toBe(8);
  });

  it('maps every refusal to a registered-shape code and an allowed status', () => {
    for (const [reason, descriptor] of Object.entries(TRANSPORT_REFUSALS)) {
      expect(descriptor.code).toMatch(/^TRANSPORT\.[A-Z_]+\.[A-Z_]+$/);
      expect([403, 404, 409]).toContain(descriptor.status);
      expect(descriptor.workingLabel).toMatch(/^TRANSPORT_[A-Z_]+$/);
      expect(reason).toMatch(/^[a-z_]+$/);
    }
    expect(TRANSPORT_REFUSALS.handover_unverified.status).toBe(403);
  });

  it('detects assurance claims and never produces one in its own copy', () => {
    for (const text of [
      'Vehicle is safe',
      'safe to drive',
      'Fit for service',
      'roadworthy',
      'All children aboard',
      'all aboard',
      'Certified vehicle',
    ]) {
      expect(containsAssuranceClaim(text)).toBe(true);
    }
    for (const value of Object.values(TRANSPORT_COPY)) {
      expect(containsAssuranceClaim(value)).toBe(false);
    }
    expect(containsAssuranceClaim('records incomplete')).toBe(false);
    expect(formatRecordedProgress(0, 0)).toBe('0 of 0 learners recorded');
    expect(formatRecordedProgress(3, 60)).toBe('3 of 60 learners recorded');
  });

  it('parses the school evidence policy fail-closed', () => {
    expect(parseEvidencePolicy(null)).toBeNull();
    expect(parseEvidencePolicy({})).toBeNull();
    expect(parseEvidencePolicy({ required_evidence_kinds: [] })).toBeNull();
    expect(
      parseEvidencePolicy({ required_evidence_kinds: 'insurance' }),
    ).toBeNull();
    expect(
      parseEvidencePolicy({ required_evidence_kinds: [3, ''] }),
    ).toBeNull();
    // One malformed entry voids the list: a typo must never weaken the policy.
    expect(
      parseEvidencePolicy({
        required_evidence_kinds: ['Insurance', 'inspection'],
      }),
    ).toBeNull();
    expect(
      parseEvidencePolicy({
        required_evidence_kinds: ['inspection', 'bad kind!'],
      }),
    ).toBeNull();
    expect(
      parseEvidencePolicy({
        required_evidence_kinds: ['capacity', 'insurance', 'insurance'],
      }),
    ).toEqual({ requiredKinds: ['capacity', 'insurance'] });
    expect(
      parseEvidencePolicy({ required_evidence_kinds: ['capacity'] }),
    ).toEqual({ requiredKinds: ['capacity'] });
  });

  it('flags invalid capacity and blank evidence references', () => {
    for (const capacity of [null, 0, -4, 2.5, Number.NaN]) {
      const verdict = evaluateVehicleRecords({
        capacity,
        evidence: completeEvidence,
        policy,
        now: NOW,
      });
      expect(verdict.blockers).toContainEqual({ code: 'capacity_invalid' });
      expect(verdict.assignable).toBe(false);
    }
    const blankReference = evaluateVehicleRecords({
      capacity: 30,
      evidence: completeEvidence.map((item) =>
        item.kind === 'insurance' ? { ...item, reference: '  ' } : item,
      ),
      policy,
      now: NOW,
    });
    expect(blankReference.blockers).toContainEqual({
      code: 'evidence_missing',
      kind: 'insurance',
    });
    // Evidence without an expiry never lapses by date alone.
    const openEnded = evaluateVehicleRecords({
      capacity: 30,
      evidence: completeEvidence.map((item) => ({ ...item, expiresAt: null })),
      policy,
      now: NOW,
    });
    expect(openEnded.assignable).toBe(true);
  });

  it('reports over-capacity and idempotent assignment replays', () => {
    expect(evaluateCapacity({ capacity: 30, seatsInUse: 31 })).toEqual({
      ok: false,
      reason: 'capacity_exceeded',
      overCapacity: true,
    });
    expect(evaluateCapacity({ capacity: 30, seatsInUse: 30 })).toEqual({
      ok: false,
      reason: 'capacity_exceeded',
      overCapacity: false,
    });
    expect(evaluateCapacity({ capacity: null, seatsInUse: 0 })).toMatchObject({
      ok: false,
    });
    expect(evaluateCapacity({ capacity: 4, seatsInUse: 1 })).toEqual({
      ok: true,
      seatsRemaining: 2,
    });
    const full = {
      actor: { kind: 'officer' as const },
      consentRef: 'consent-1',
      routePublished: true,
      vehicleRecords: completeRecords(),
      capacity: { capacity: 30, seatsInUse: 30 },
    };
    // A replay returns the first assignment even though the trip is now full.
    expect(evaluateAssignment({ ...full, alreadyAssigned: true })).toEqual({
      outcome: 'already_assigned',
    });
    // A draft route never enrolls a rider.
    expect(
      evaluateAssignment({
        ...full,
        alreadyAssigned: false,
        routePublished: false,
        capacity: { capacity: 30, seatsInUse: 1 },
      }),
    ).toEqual({ outcome: 'refused', reason: 'route_not_published' });
    expect(
      evaluateAssignment({
        ...full,
        alreadyAssigned: false,
        capacity: { capacity: 30, seatsInUse: 31 },
      }),
    ).toEqual({
      outcome: 'refused',
      reason: 'capacity_exceeded',
      overCapacity: true,
    });
  });

  it('derives the custody state from events and the assignment only', () => {
    const state = (
      assigned: boolean,
      ...kinds: Array<
        'boarded' | 'alighted' | 'uncertain' | 'uncertain_resolved'
      >
    ) =>
      deriveCustodyState({ assigned, events: kinds.map((kind) => ({ kind })) });
    expect(state(false)).toBe('unassigned');
    expect(state(true)).toBe('assigned');
    expect(state(true, 'boarded')).toBe('boarded');
    expect(state(true, 'boarded', 'alighted')).toBe('alighted');
    expect(state(true, 'boarded', 'uncertain')).toBe('uncertain');
    expect(state(true, 'boarded', 'uncertain', 'uncertain_resolved')).toBe(
      'alighted',
    );
    // An unresolved uncertain report dominates a release in every event order.
    expect(state(true, 'boarded', 'alighted', 'uncertain')).toBe('uncertain');
    expect(state(true, 'boarded', 'uncertain', 'alighted')).toBe('uncertain');
    expect(state(true, 'uncertain', 'alighted', 'boarded')).toBe('uncertain');
    expect(
      state(true, 'boarded', 'alighted', 'uncertain', 'uncertain_resolved'),
    ).toBe('alighted');
  });

  it('applies the authority window and revocation exactly', () => {
    expect(isAuthorityCurrent(authority('g'), NOW)).toBe(true);
    expect(isAuthorityCurrent(authority('g', { validTo: null }), NOW)).toBe(
      true,
    );
    expect(isAuthorityCurrent(authority('g', { validFrom: day(1) }), NOW)).toBe(
      false,
    );
    expect(isAuthorityCurrent(authority('g', { validTo: NOW }), NOW)).toBe(
      false,
    );
    expect(isAuthorityCurrent(authority('g', { revokedAt: NOW }), NOW)).toBe(
      false,
    );
  });

  it('refuses release without verification, recipient or a matching authority', () => {
    const base = {
      state: 'boarded' as const,
      outcome: 'confirmed' as const,
      authorities: [authority('guardian-1'), authority('guardian-2')],
      now: NOW,
    };
    expect(
      evaluateAlighting({
        ...base,
        recipient: { ref: 'guardian-1', verificationRef: '  ' },
      }),
    ).toEqual({ outcome: 'refused', reason: 'handover_unverified' });
    expect(
      evaluateAlighting({
        ...base,
        recipient: { ref: 'stranger', verificationRef: 'id-check-1' },
      }),
    ).toEqual({ outcome: 'refused', reason: 'handover_unverified' });
    // A later authority row for the same recipient that is current wins.
    expect(
      evaluateAlighting({
        ...base,
        authorities: [
          authority('guardian-1', { validTo: day(-2) }),
          authority('guardian-1'),
        ],
        recipient: { ref: 'guardian-1', verificationRef: 'id-check-1' },
      }),
    ).toEqual({ outcome: 'alight', custodyChange: true });
  });

  it('treats a repeated uncertain capture as the one already recorded', () => {
    expect(
      evaluateAlighting({
        state: 'uncertain',
        outcome: 'uncertain',
        recipient: { ref: null, verificationRef: null },
        authorities: [],
        now: NOW,
      }),
    ).toEqual({ outcome: 'duplicate' });
  });

  it('keeps uncertain handovers open until a different named human resolves them', () => {
    const base = {
      state: 'uncertain' as const,
      actorUserId: 'officer-1',
      recordedBy: 'driver-1',
      actorIsOfficer: true,
      reason: 'Guardian confirmed by phone call and ID at school office',
      verificationRef: 'id-check-9',
      alreadyResolved: false,
    };
    expect(evaluateHandoverResolution(base)).toEqual({ outcome: 'resolve' });
    expect(
      evaluateHandoverResolution({ ...base, alreadyResolved: true }),
    ).toEqual({ outcome: 'duplicate' });
    expect(
      evaluateHandoverResolution({ ...base, actorUserId: 'driver-1' }),
    ).toEqual({ outcome: 'refused', reason: 'actor_not_authorized' });
    expect(
      evaluateHandoverResolution({ ...base, actorIsOfficer: false }),
    ).toEqual({ outcome: 'refused', reason: 'actor_not_authorized' });
    expect(evaluateHandoverResolution({ ...base, reason: ' ' })).toEqual({
      outcome: 'refused',
      reason: 'handover_unverified',
    });
    expect(
      evaluateHandoverResolution({ ...base, verificationRef: null }),
    ).toEqual({ outcome: 'refused', reason: 'handover_unverified' });
    expect(evaluateHandoverResolution({ ...base, state: 'boarded' })).toEqual({
      outcome: 'refused',
      reason: 'handover_not_open',
    });
  });

  it('flags any field outside the declared minimum data', () => {
    expect(
      findForbiddenFields({
        id: 'x',
        nested: {
          home_address: 'secret',
          latitude: 1.2,
          list: [{ gps_trail: [] }, { ok: true }],
        },
        date_of_birth: '2015-01-01',
        phoneNumber: '+254700000001',
      }).sort(),
    ).toEqual([
      'date_of_birth',
      'nested.home_address',
      'nested.latitude',
      'nested.list[0].gps_trail',
      'phoneNumber',
    ]);
    expect(findForbiddenFields(null)).toEqual([]);
    expect(findForbiddenFields('text')).toEqual([]);
  });
});
