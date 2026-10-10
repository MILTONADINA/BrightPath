import {
  AUTOMATIC_CONSEQUENCES,
  LIBRARY_CAPABILITIES,
  LIBRARY_CUSTODY_EVENTS,
  LIBRARY_CUSTODY_STATES,
  LIBRARY_HOLD_CEILING_DAYS,
  LIBRARY_OPERATIONS,
  automaticConsequencesOf,
  classifyAppealTimeliness,
  classifyOverdue,
  computeAppealWindowEnd,
  decideCustodyTransition,
  deriveLicenceSeats,
  deriveTitleAvailability,
  digitalAccessAllowed,
  formatMinorUnits,
  isLibraryOperationAdmitted,
  libraryCurrencyExponent,
  normalizeCopyIdentifier,
  parseFinePolicyVersion,
  planAppealDecision,
  planAppealOutcome,
  planCopyRegistration,
  planCopyRetirement,
  planFineAssessment,
  planIntentReplay,
  planLicenceTerms,
  planLoanCommit,
  planLossCustody,
  planLossRecord,
  planLossReview,
  planReservationRelease,
  planReservationTerms,
  planReturn,
  planTitleRevision,
  reconcileCustodyClaims,
  type CustodyClaim,
} from './graph-library-policy-helper';

const POLICY_ROW = {
  policy_version: '2026-T1',
  currency: 'KES',
  cap_minor: 50000,
  appeal_window_days: 7,
  late_appeal_rule: 'ACCEPT_FOR_REVIEW',
  approved_at: '2026-01-05T08:00:00Z',
  approved_by: '00000000-0000-4000-8000-0000000000a1',
};

const loanClaim = (
  intentId: string,
  claimant: string,
  expectedVersion: number,
): CustodyClaim & { intentId: string } => ({
  intentId,
  event: 'LOAN',
  expectedVersion,
  claimant,
});

/**
 * Which kernel decisions production code calls, and which the D2 anchors prove as
 * CONTRACT ONLY (BP-GLOBAL-AC-012: an anchor must not claim more than it proves).
 *
 * Called by the library services (so a D3-D5 case exercises them through the
 * authoritative boundary): decideCustodyTransition, deriveTitleAvailability,
 * deriveLicenceSeats, normalizeCopyIdentifier, planCopyRegistration,
 * planCopyRetirement, planFineAssessment, planAppealDecision, planAppealOutcome,
 * planIntentReplay, planLicenceTerms, planLoanCommit, planLossCustody,
 * planLossRecord, planLossReview, planReservationRelease, planReservationTerms,
 * planReturn, planTitleRevision, the appeal-window and money helpers.
 *
 * CONTRACT ONLY - no production caller exists today, by design, and the anchors that
 * name them prove the target contract a future operation must satisfy, not a
 * behaviour of a running route:
 *  - digitalAccessAllowed: there is no digital-access operation yet (licence seats
 *    are claimed through a reservation; a seat check is deriveLicenceSeats). It is
 *    the rule the file-handling profile (OWNER-EXPORT-FILE-SUCCESSORS) must call.
 *  - classifyOverdue: no route reports overdue state; the portal derives it. It
 *    pins that a due date alone implies no loss, fine or record block.
 *  - isLibraryOperationAdmitted and LIBRARY_OPERATIONS admission: admission today is
 *    the global ReleaseAdmissionGuard (every product route 503s in a release-
 *    restricted runtime); per-operation admission is ADR-007 (proposed).
 *  - automaticConsequencesOf: the closed table the scheduler and any future job
 *    must obey (the one job, the expiry sweep, releases capacity only).
 * The behaviour of every one of these AT THE ROUTE is proven by the D4/D5 cases
 * (no automatic loss or fine on a due date; a lapsed hold frees the copy).
 */
describe('Library policy helper', () => {
  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', () => {
    const plan = planTitleRevision({
      title: 'Things Fall Apart',
      author: 'Chinua Achebe',
      language: 'en',
    });
    expect(plan).toEqual({
      ok: true,
      fields: ['title', 'author', 'language'],
      effects: {
        createsCopy: false,
        createsLicence: false,
        touchesLoans: false,
        touchesReservations: false,
        changesAvailability: false,
      },
    });

    // A title with no copies has no availability, however often it is revised.
    expect(deriveTitleAvailability({})).toEqual({
      available: 0,
      reserved: 0,
      onLoan: 0,
      lost: 0,
      retired: 0,
      circulating: 0,
    });

    // Availability, copy, licence and scope columns are never writable here.
    expect(
      planTitleRevision({
        title: 'X',
        total_copies: 5,
        available_copies: 5,
        concurrency_limit: 3,
        copy_identifier: 'C-1',
        tenant_id: 't',
        organization_id: 'o',
        version: 9,
      }),
    ).toEqual({
      ok: false,
      reason: 'NON_BIBLIOGRAPHIC',
      forbidden: [
        'total_copies',
        'available_copies',
        'concurrency_limit',
        'copy_identifier',
        'tenant_id',
        'organization_id',
        'version',
      ],
    });
    expect(planTitleRevision({})).toEqual({
      ok: false,
      reason: 'EMPTY',
      forbidden: [],
    });
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', () => {
    const before = deriveTitleAvailability({ AVAILABLE: 1 });
    const existing = new Set(['C-001']);
    const valid = {
      callerOrganizationId: 'S1',
      titleOrganizationId: 'S1',
      identifier: 'C-002',
      existingIdentifiers: existing,
    };

    expect(planCopyRegistration({ ...valid, identifier: 'c-001' })).toEqual({
      ok: false,
      reason: 'DUPLICATE_IDENTIFIER',
      identifier: 'C-001',
    });
    expect(
      planCopyRegistration({ ...valid, requestedOrganizationId: 'S2' }),
    ).toEqual({ ok: false, reason: 'WRONG_SCHOOL' });
    expect(
      planCopyRegistration({ ...valid, titleOrganizationId: 'S2' }),
    ).toEqual({ ok: false, reason: 'WRONG_SCHOOL' });
    expect(planCopyRegistration({ ...valid, identifier: '  ' })).toEqual({
      ok: false,
      reason: 'IDENTIFIER_INVALID',
    });

    // Every refusal leaves availability exactly as it was.
    expect(deriveTitleAvailability({ AVAILABLE: 1 })).toEqual(before);
    expect(planCopyRegistration(valid)).toEqual({
      ok: true,
      identifier: 'C-002',
    });

    // Retirement never closes an outstanding loan or hides a reservation.
    expect(
      planCopyRetirement({ custodyState: 'ON_LOAN', hasOpenLoan: true }),
    ).toEqual({ ok: false, reason: 'OPEN_LOAN' });
    expect(
      planCopyRetirement({ custodyState: 'LOST', hasOpenLoan: true }),
    ).toEqual({ ok: false, reason: 'OPEN_LOAN' });
    expect(
      planCopyRetirement({ custodyState: 'RESERVED', hasOpenLoan: false }),
    ).toEqual({ ok: false, reason: 'RESERVED' });
    expect(
      planCopyRetirement({ custodyState: 'AVAILABLE', hasOpenLoan: false }),
    ).toEqual({ ok: true, from: 'AVAILABLE', closesLoan: false });
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', () => {
    const snapshot = { state: 'AVAILABLE', version: 1 } as const;
    const outcome = reconcileCustodyClaims(snapshot, [
      loanClaim('intent-1', 'student:a', 1),
      loanClaim('intent-2', 'student:b', 1),
    ]);

    // Exactly one valid custody transition; the loser is kept, not dropped.
    expect(outcome.snapshot).toEqual({ state: 'ON_LOAN', version: 2 });
    expect(outcome.results).toEqual([
      {
        intentId: 'intent-1',
        outcome: 'COMMITTED',
        from: 'AVAILABLE',
        to: 'ON_LOAN',
        resultingVersion: 2,
      },
      {
        intentId: 'intent-2',
        outcome: 'CONFLICTED',
        reason: 'VERSION_STALE',
        currentVersion: 2,
        currentState: 'ON_LOAN',
      },
    ]);

    // A conflict is never turned into a fine, a loss or an educational block.
    expect(automaticConsequencesOf('CUSTODY_CONFLICT')).toEqual([]);

    // Return stays possible afterwards, with no fine or record block.
    expect(
      decideCustodyTransition(outcome.snapshot, {
        event: 'RETURN',
        expectedVersion: 2,
      }),
    ).toEqual({
      outcome: 'APPLY',
      from: 'ON_LOAN',
      to: 'AVAILABLE',
      nextVersion: 3,
    });

    // The same planner arbitrates a licence seat allocation.
    const seat = reconcileCustodyClaims({ state: 'AVAILABLE', version: 7 }, [
      { intentId: 's-1', event: 'RESERVE', expectedVersion: 7, claimant: 'a' },
      { intentId: 's-2', event: 'RESERVE', expectedVersion: 7, claimant: 'b' },
    ]);
    expect(seat.results.map((r) => r.outcome)).toEqual([
      'COMMITTED',
      'CONFLICTED',
    ]);
  });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', () => {
    const parsed = parseFinePolicyVersion(POLICY_ROW);
    expect(parsed.ok).toBe(true);

    // 2026-03-03 00:30 in Africa/Nairobi (UTC+3) is still 2026-03-02 in UTC:
    // the window is counted in school-local calendar days, not UTC days.
    const assessedAt = new Date('2026-03-02T21:30:00Z');
    const closesAt = computeAppealWindowEnd(assessedAt, 'Africa/Nairobi', 7);
    expect(closesAt.toISOString()).toBe('2026-03-10T21:00:00.000Z');
    expect(
      classifyAppealTimeliness(
        new Date('2026-03-10T20:59:59Z'),
        closesAt,
        'ACCEPT_FOR_REVIEW',
      ),
    ).toBe('TIMELY');

    // Late appeals are handled only by the policy's own rule, never a default.
    const late = new Date('2026-03-10T21:00:00Z');
    expect(classifyAppealTimeliness(late, closesAt, 'ACCEPT_FOR_REVIEW')).toBe(
      'LATE_ACCEPTED_FOR_REVIEW',
    );
    expect(classifyAppealTimeliness(late, closesAt, 'REFUSE')).toBe(
      'LATE_REFUSED',
    );
    expect(classifyAppealTimeliness(late, closesAt, undefined)).toBe(
      'LATE_RULE_MISSING',
    );

    // The disputed value is preserved verbatim; a reversal appends a fact.
    const obligation = {
      amountMinor: 12050,
      currency: 'KES',
      ledgerRef: 'L-1',
    };
    expect(planAppealOutcome('REVERSE', obligation)).toEqual({
      disputedValue: { amountMinor: 12050, currency: 'KES' },
      appends: [
        {
          kind: 'REVERSAL',
          amountMinor: 12050,
          currency: 'KES',
          reverses: 'L-1',
        },
      ],
      originalMutated: false,
    });
    expect(planAppealOutcome('UPHOLD', obligation)).toEqual({
      disputedValue: { amountMinor: 12050, currency: 'KES' },
      appends: [],
      originalMutated: false,
    });

    // Neither the assessor nor a bare role label can decide the outcome.
    expect(
      planAppealDecision({
        actorId: 'a',
        assessorId: 'a',
        holdsDecideCapability: true,
      }),
    ).toEqual({ ok: false, reason: 'ASSESSOR_CANNOT_DECIDE' });
    expect(
      planAppealDecision({
        actorId: 'b',
        assessorId: 'a',
        holdsDecideCapability: false,
      }),
    ).toEqual({ ok: false, reason: 'CAPABILITY_REQUIRED' });
    expect(
      planAppealDecision({
        actorId: 'b',
        assessorId: 'a',
        holdsDecideCapability: true,
      }),
    ).toEqual({ ok: true });
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', () => {
    // Recording a loss is a custody fact with no monetary effect at all.
    expect(
      planLossRecord({ trigger: 'HUMAN_OPERATION', kind: 'LOST' }),
    ).toEqual({
      ok: true,
      kind: 'LOST',
      balanceEffect: 'NONE',
      obligationCreated: false,
    });

    const base = {
      policy: POLICY_ROW as unknown,
      schoolCurrency: 'KES',
      requestCurrency: 'KES',
      amountMinor: 3000,
      source: { kind: 'LOSS', reviewed: true, borrowerSameSchool: true },
      assessedSoFarMinor: 0,
    } as const;

    // An obligation exists only under an approved policy version.
    expect(planFineAssessment({ ...base, policy: undefined })).toEqual({
      ok: false,
      status: 422,
      reason: 'NO_APPROVED_POLICY_VERSION',
    });
    expect(
      planFineAssessment({
        ...base,
        policy: { ...POLICY_ROW, approved_at: null },
      }),
    ).toMatchObject({ ok: false, reason: 'NO_APPROVED_POLICY_VERSION' });
    expect(planFineAssessment({ ...base, requestCurrency: 'USD' })).toEqual({
      ok: false,
      status: 422,
      reason: 'CURRENCY_MISMATCH',
    });
    expect(planFineAssessment({ ...base, schoolCurrency: 'UGX' })).toEqual({
      ok: false,
      status: 422,
      reason: 'CURRENCY_MISMATCH',
    });
    expect(planFineAssessment({ ...base, amountMinor: 50001 })).toEqual({
      ok: false,
      status: 422,
      reason: 'NO_HEADROOM',
    });
    expect(
      planFineAssessment({
        ...base,
        assessedSoFarMinor: 50000,
        amountMinor: 1,
      }),
    ).toMatchObject({ ok: false, reason: 'NO_HEADROOM' });
    expect(
      planFineAssessment({
        ...base,
        source: { kind: 'LOSS', reviewed: false, borrowerSameSchool: true },
      }),
    ).toMatchObject({ ok: false, reason: 'SOURCE_NOT_ELIGIBLE' });
    expect(
      planFineAssessment({
        ...base,
        source: { kind: 'LOAN', reviewed: true, borrowerSameSchool: false },
      }),
    ).toMatchObject({ ok: false, reason: 'SCOPE_MISMATCH' });

    // Currency, policy version, source and headroom are all bound; the
    // obligation never blocks a return or the learner's educational records.
    expect(planFineAssessment(base)).toEqual({
      ok: true,
      bind: {
        currency: 'KES',
        policyVersion: '2026-T1',
        sourceKind: 'LOSS',
        amountMinor: 3000,
        headroomRemainingMinor: 47000,
      },
      blocksReturn: false,
      blocksEducationalRecords: false,
    });
    expect(formatMinorUnits(3000, 'KES')).toBe('30.00');
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', () => {
    const now = new Date('2026-05-01T00:00:00Z');
    const licence = (
      activeSeats: number,
      expiresAt = new Date('2026-06-01T00:00:00Z'),
    ) => ({ concurrencyLimit: 2, activeSeats, expiresAt, now });

    // A title and a physical copy confer no digital right on their own.
    expect(
      digitalAccessAllowed({
        hasTitle: true,
        hasPhysicalCopy: true,
        licence: null,
      }),
    ).toBe(false);

    // Capacity 2: the first two seats are granted, the third is denied.
    expect(deriveLicenceSeats(licence(0)).newAccessAllowed).toBe(true);
    expect(deriveLicenceSeats(licence(1))).toEqual({
      expired: false,
      seatsInUse: 1,
      seatsFree: 1,
      exhausted: false,
      newAccessAllowed: true,
      reconciliationAllowed: true,
    });
    expect(deriveLicenceSeats(licence(2))).toEqual({
      expired: false,
      seatsInUse: 2,
      seatsFree: 0,
      exhausted: true,
      newAccessAllowed: false,
      reconciliationAllowed: true,
    });

    // Expiry denies new access but a required return still reconciles.
    const expired = deriveLicenceSeats(
      licence(1, new Date('2026-05-01T00:00:00Z')),
    );
    expect(expired).toMatchObject({
      expired: true,
      newAccessAllowed: false,
      reconciliationAllowed: true,
    });
    expect(
      digitalAccessAllowed({
        hasTitle: true,
        hasPhysicalCopy: true,
        licence: licence(1),
      }),
    ).toBe(true);
    expect(
      digitalAccessAllowed({
        hasTitle: true,
        hasPhysicalCopy: true,
        licence: licence(2),
      }),
    ).toBe(false);

    // The licence terms themselves are validated at registration.
    expect(
      planLicenceTerms({
        entitlementRef: 'pub-123',
        concurrencyLimit: 0,
        expiresAt: new Date('2026-06-01T00:00:00Z'),
        now,
      }),
    ).toEqual({ ok: false, reason: 'LIMIT_NOT_POSITIVE' });
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', () => {
    const outcome = reconcileCustodyClaims({ state: 'AVAILABLE', version: 4 }, [
      loanClaim('t-1', 'student:a', 4),
      loanClaim('t-2', 'student:b', 4),
    ]);
    expect(
      outcome.results.filter((r) => r.outcome === 'COMMITTED'),
    ).toHaveLength(1);
    expect(outcome.results.filter((r) => r.outcome === 'CONFLICTED')).toEqual([
      expect.objectContaining({ intentId: 't-2', reason: 'VERSION_STALE' }),
    ]);

    const facts = {
      callerOrganizationId: 'S1',
      copyOrganizationId: 'S1',
      borrowerOrganizationId: 'S1',
      borrowerRef: 'student:a',
      copyId: 'copy-1',
      copyState: 'AVAILABLE',
      reservation: null,
      now: new Date('2026-05-01T00:00:00Z'),
    } as const;
    expect(planLoanCommit(facts)).toEqual({
      ok: true,
      expectedState: 'AVAILABLE',
      fulfilsReservation: false,
    });
    // Wrong borrower school, stale reservation and licence mismatch refuse.
    expect(planLoanCommit({ ...facts, borrowerOrganizationId: 'S2' })).toEqual({
      ok: false,
      reason: 'WRONG_SCHOOL',
    });
    const reservation = {
      kind: 'COPY',
      state: 'active',
      holderRef: 'student:a',
      expiresAt: new Date('2026-05-02T00:00:00Z'),
      targetId: 'copy-1',
    } as const;
    const reserved = { ...facts, copyState: 'RESERVED', reservation } as const;
    expect(planLoanCommit(reserved)).toEqual({
      ok: true,
      expectedState: 'RESERVED',
      fulfilsReservation: true,
    });
    expect(
      planLoanCommit({
        ...reserved,
        reservation: {
          ...reservation,
          expiresAt: new Date('2026-04-30T00:00:00Z'),
        },
      }),
    ).toEqual({ ok: false, reason: 'STALE_RESERVATION' });
    expect(
      planLoanCommit({
        ...reserved,
        reservation: { ...reservation, holderRef: 'student:b' },
      }),
    ).toEqual({ ok: false, reason: 'STALE_RESERVATION' });
    expect(
      planLoanCommit({
        ...reserved,
        reservation: { ...reservation, kind: 'LICENCE' },
      }),
    ).toEqual({ ok: false, reason: 'LICENCE_MISMATCH' });

    // A delayed acknowledgement resolves the same loan identity.
    const stored = {
      operation: 'library.loan.commit',
      actorId: 'u1',
      digest: 'd1',
      resultId: 'loan-1',
    };
    expect(
      planIntentReplay(stored, {
        operation: 'library.loan.commit',
        actorId: 'u1',
        digest: 'd1',
      }),
    ).toEqual({ action: 'REPLAY', resultId: 'loan-1' });
    expect(
      planIntentReplay(stored, {
        operation: 'library.loan.commit',
        actorId: 'u1',
        digest: 'd2',
      }),
    ).toEqual({
      action: 'REJECT',
      reason: 'INTENT_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', () => {
    expect(classifyOverdue('2026-03-01', '2026-03-20')).toEqual({
      overdue: true,
      daysOverdue: 19,
      impliesLoss: false,
      impliesFine: false,
      blocksEducationalRecords: false,
    });
    expect(classifyOverdue('2026-03-01', '2026-03-01')).toMatchObject({
      overdue: false,
      daysOverdue: 0,
    });
    for (const trigger of [
      'DUE_DATE_PASSED',
      'MISSING_RETURN',
      'OUTSTANDING_FINE',
    ] as const) {
      expect(automaticConsequencesOf(trigger)).toEqual([]);
    }
    for (const trigger of [
      'DUE_DATE_PASSED',
      'MISSING_RETURN',
      'JOB',
    ] as const) {
      expect(planLossRecord({ trigger, kind: 'LOST' })).toEqual({
        ok: false,
        reason: 'AUTOMATIC_LOSS_FORBIDDEN',
      });
    }

    // A loss is reviewed by a distinct person; a correction appends a version
    // and keeps the earlier custody evidence.
    const prior = {
      version: 1,
      kind: 'LOST',
      recordedBy: 'librarian-1',
      custodyEvidence: {
        copyState: 'ON_LOAN',
        copyVersion: 7,
        loanId: 'loan-1',
      },
    } as const;
    expect(
      planLossReview({ prior, reviewer: 'librarian-1', decision: 'CONFIRM' }),
    ).toEqual({ ok: false, reason: 'REVIEWER_CONFLICT' });
    expect(
      planLossReview({
        prior,
        reviewer: 'head-1',
        decision: 'CORRECT',
        correctedKind: 'DAMAGED',
      }),
    ).toEqual({
      ok: true,
      nextVersion: 2,
      supersedesVersion: 1,
      kind: 'DAMAGED',
      priorEvidenceRetained: prior.custodyEvidence,
    });
    expect(
      planLossReview({ prior, reviewer: 'head-1', decision: 'CONFIRM' }),
    ).toMatchObject({ ok: true, kind: 'LOST', nextVersion: 2 });
    expect(
      planLossReview({ prior, reviewer: 'head-1', decision: 'CORRECT' }),
    ).toEqual({ ok: false, reason: 'CORRECTION_REQUIRED' });
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', () => {
    const outcome = reconcileCustodyClaims({ state: 'AVAILABLE', version: 1 }, [
      { intentId: 'd-1', event: 'RESERVE', expectedVersion: 1, claimant: 'a' },
      { intentId: 'd-2', event: 'RESERVE', expectedVersion: 1, claimant: 'b' },
    ]);
    expect(outcome.snapshot).toEqual({ state: 'RESERVED', version: 2 });
    expect(outcome.results.map((r) => r.outcome)).toEqual([
      'COMMITTED',
      'CONFLICTED',
    ]);

    // A reservation is a claim, not a loan and not a physical handover.
    expect(
      planReservationTerms({
        kind: 'COPY',
        expiresAt: new Date('2026-05-02T00:00:00Z'),
        now: new Date('2026-05-01T00:00:00Z'),
      }),
    ).toEqual({
      ok: true,
      effectiveExpiresAt: new Date('2026-05-02T00:00:00Z'),
      createsLoan: false,
      physicalHandover: false,
    });

    // Cancel and expiry release capacity once, however often replayed.
    expect(planReservationRelease({ state: 'active' })).toEqual({
      apply: true,
      createsLoan: false,
      physicalHandover: false,
    });
    for (const state of ['cancelled', 'expired', 'fulfilled']) {
      expect(planReservationRelease({ state })).toEqual({
        apply: false,
        createsLoan: false,
        physicalHandover: false,
      });
    }
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', () => {
    const recorded = {
      action: 'RECORD',
      releasesAvailability: true,
      conditionDispute: 'NONE',
    };
    expect(planReturn({ loanReturnedAt: null })).toEqual(recorded);
    // Fine and debt state are not inputs: supplying them changes nothing.
    expect(
      planReturn({
        loanReturnedAt: null,
        outstandingFineMinor: 90000,
      } as never),
    ).toEqual(recorded);

    // Disputed condition is a separate fact, never a precondition.
    expect(
      planReturn({ loanReturnedAt: null, conditionDisputed: true }),
    ).toEqual({
      action: 'RECORD',
      releasesAvailability: true,
      conditionDispute: 'SEPARATE_FACT',
    });

    // A duplicate return replays the first result and releases nothing.
    expect(
      planReturn({ loanReturnedAt: new Date('2026-03-02T10:00:00Z') }),
    ).toEqual({
      action: 'REPLAY',
      releasesAvailability: false,
      conditionDispute: 'NONE',
    });
    expect(
      decideCustodyTransition(
        { state: 'AVAILABLE', version: 3 },
        { event: 'RETURN', expectedVersion: 2 },
      ),
    ).toEqual({
      outcome: 'CONFLICT',
      reason: 'VERSION_STALE',
      currentVersion: 3,
      currentState: 'AVAILABLE',
    });
  });
});

describe('Library policy helper contract details', () => {
  it('declares a closed capability vocabulary and a non-activating operation catalogue', () => {
    expect(new Set(LIBRARY_CAPABILITIES).size).toBe(10);
    expect(LIBRARY_CUSTODY_STATES).toEqual([
      'AVAILABLE',
      'RESERVED',
      'ON_LOAN',
      'LOST',
      'RETIRED',
    ]);
    expect(LIBRARY_CUSTODY_EVENTS).toContain('REGISTER');
    for (const operation of LIBRARY_OPERATIONS) {
      expect([...LIBRARY_CAPABILITIES, 'BORROWER_STANDING']).toContain(
        operation.capability,
      );
      expect(operation.idempotency).toBe('ZERO_OR_ONE');
      // Nothing is admitted without a release profile that names it.
      expect(isLibraryOperationAdmitted(null, operation.id)).toBe(false);
      expect(isLibraryOperationAdmitted(undefined, operation.id)).toBe(false);
      expect(isLibraryOperationAdmitted({}, operation.id)).toBe(false);
      expect(
        isLibraryOperationAdmitted(
          { admitted_operations: [operation.id] },
          operation.id,
        ),
      ).toBe(true);
    }
    expect(
      isLibraryOperationAdmitted(
        { admitted_operations: ['library.unknown'] },
        'library.unknown',
      ),
    ).toBe(false);
    expect(new Set(LIBRARY_OPERATIONS.map((o) => o.id)).size).toBe(
      LIBRARY_OPERATIONS.length,
    );
  });

  it('refuses every illegal custody transition and keeps the version monotonic', () => {
    const state = (s: (typeof LIBRARY_CUSTODY_STATES)[number], v = 1) => ({
      state: s,
      version: v,
    });
    const refuse = (
      s: (typeof LIBRARY_CUSTODY_STATES)[number],
      event: CustodyClaim['event'],
    ) => decideCustodyTransition(state(s), { event, expectedVersion: 1 });
    expect(refuse('AVAILABLE', 'RETURN')).toEqual({
      outcome: 'REFUSE',
      reason: 'ILLEGAL_TRANSITION',
    });
    expect(refuse('ON_LOAN', 'RESERVE')).toMatchObject({ outcome: 'REFUSE' });
    expect(refuse('RETIRED', 'LOAN')).toMatchObject({ outcome: 'REFUSE' });
    expect(refuse('ON_LOAN', 'RETIRE')).toMatchObject({ outcome: 'REFUSE' });
    expect(refuse('RESERVED', 'LOSS')).toMatchObject({ outcome: 'REFUSE' });
    expect(refuse('RESERVED', 'RELEASE')).toEqual({
      outcome: 'APPLY',
      from: 'RESERVED',
      to: 'AVAILABLE',
      nextVersion: 2,
    });
    expect(refuse('LOST', 'RETURN')).toMatchObject({ to: 'AVAILABLE' });
    expect(refuse('LOST', 'RETIRE')).toMatchObject({ to: 'RETIRED' });
    // A reserved copy can only be lent to the reservation holder.
    expect(
      decideCustodyTransition(state('RESERVED'), {
        event: 'LOAN',
        expectedVersion: 1,
        claimant: 'b',
        reservationHolder: 'a',
      }),
    ).toEqual({ outcome: 'REFUSE', reason: 'RESERVED_FOR_OTHER' });
    expect(
      decideCustodyTransition(state('RESERVED'), {
        event: 'LOAN',
        expectedVersion: 1,
        claimant: 'a',
        reservationHolder: 'a',
      }),
    ).toMatchObject({ outcome: 'APPLY', to: 'ON_LOAN' });
  });

  it('reconciles refused claims without moving the snapshot', () => {
    const outcome = reconcileCustodyClaims({ state: 'AVAILABLE', version: 1 }, [
      { intentId: 'x', event: 'RETURN', expectedVersion: 1 },
    ]);
    expect(outcome.snapshot).toEqual({ state: 'AVAILABLE', version: 1 });
    expect(outcome.results).toEqual([
      { intentId: 'x', outcome: 'REFUSED', reason: 'ILLEGAL_TRANSITION' },
    ]);
  });

  it('keeps the automatic-consequence table closed and free of fines and losses', () => {
    expect(Object.keys(AUTOMATIC_CONSEQUENCES).sort()).toEqual([
      'CUSTODY_CONFLICT',
      'DUE_DATE_PASSED',
      'LICENCE_EXPIRED',
      'MISSING_RETURN',
      'OUTSTANDING_FINE',
      'RESERVATION_EXPIRED',
    ]);
    expect(automaticConsequencesOf('LICENCE_EXPIRED')).toEqual([
      'DENY_NEW_ACCESS',
    ]);
    expect(automaticConsequencesOf('RESERVATION_EXPIRED')).toEqual([
      'RELEASE_CAPACITY',
    ]);
    for (const consequences of Object.values(AUTOMATIC_CONSEQUENCES)) {
      for (const consequence of consequences) {
        expect(consequence).not.toMatch(/FINE|LOSS|BLOCK/);
      }
    }
  });

  it('derives availability by counting custody states only', () => {
    expect(
      deriveTitleAvailability({
        AVAILABLE: 3,
        RESERVED: 1,
        ON_LOAN: 2,
        LOST: 1,
        RETIRED: 4,
      }),
    ).toEqual({
      available: 3,
      reserved: 1,
      onLoan: 2,
      lost: 1,
      retired: 4,
      circulating: 6,
    });
    expect(deriveTitleAvailability({ AVAILABLE: -2 }).available).toBe(0);
  });

  it('normalises copy identifiers and rejects unsafe ones', () => {
    expect(normalizeCopyIdentifier(' c-001 ')).toBe('C-001');
    expect(normalizeCopyIdentifier('lib/2026.0042')).toBe('LIB/2026.0042');
    expect(normalizeCopyIdentifier('')).toBeNull();
    expect(normalizeCopyIdentifier('a'.repeat(65))).toBeNull();
    expect(normalizeCopyIdentifier('bad id')).toBeNull();
    expect(normalizeCopyIdentifier("x'; drop")).toBeNull();
  });

  it('validates licence terms and reservation terms', () => {
    const now = new Date('2026-05-01T00:00:00Z');
    const future = new Date('2026-06-01T00:00:00Z');
    expect(
      planLicenceTerms({
        entitlementRef: 'p',
        concurrencyLimit: 2,
        expiresAt: future,
        now,
      }),
    ).toEqual({ ok: true });
    expect(
      planLicenceTerms({
        entitlementRef: ' ',
        concurrencyLimit: 2,
        expiresAt: future,
        now,
      }),
    ).toEqual({ ok: false, reason: 'ENTITLEMENT_REQUIRED' });
    expect(
      planLicenceTerms({
        entitlementRef: 'p',
        concurrencyLimit: 1.5,
        expiresAt: future,
        now,
      }),
    ).toEqual({ ok: false, reason: 'LIMIT_NOT_POSITIVE' });
    expect(
      planLicenceTerms({
        entitlementRef: 'p',
        concurrencyLimit: 2,
        expiresAt: now,
        now,
      }),
    ).toEqual({ ok: false, reason: 'EXPIRY_NOT_FUTURE' });

    expect(planReservationTerms({ kind: 'COPY', expiresAt: now, now })).toEqual(
      { ok: false, reason: 'EXPIRY_NOT_FUTURE' },
    );
    // A seat can never outlive the licence that grants it.
    expect(
      planReservationTerms({
        kind: 'LICENCE',
        expiresAt: new Date('2026-07-01T00:00:00Z'),
        licenceExpiresAt: future,
        now,
      }),
    ).toMatchObject({ ok: true, effectiveExpiresAt: future });
    expect(
      planReservationTerms({
        kind: 'LICENCE',
        expiresAt: new Date('2026-05-10T00:00:00Z'),
        licenceExpiresAt: now,
        now,
      }),
    ).toEqual({ ok: false, reason: 'LICENCE_EXPIRED' });
  });

  it('rejects a mismatched or foreign loan commit', () => {
    const facts = {
      callerOrganizationId: 'S1',
      copyOrganizationId: 'S1',
      borrowerOrganizationId: 'S1',
      borrowerRef: 'student:a',
      copyId: 'copy-1',
      copyState: 'AVAILABLE',
      reservation: null,
      now: new Date('2026-05-01T00:00:00Z'),
    } as const;
    expect(planLoanCommit({ ...facts, copyOrganizationId: 'S2' })).toEqual({
      ok: false,
      reason: 'WRONG_SCHOOL',
    });
    expect(planLoanCommit({ ...facts, copyState: 'RESERVED' })).toEqual({
      ok: false,
      reason: 'RESERVED_FOR_OTHER',
    });
    expect(planLoanCommit({ ...facts, copyState: 'ON_LOAN' })).toEqual({
      ok: false,
      reason: 'NOT_AVAILABLE',
    });
    expect(
      planLoanCommit({
        ...facts,
        reservation: {
          kind: 'COPY',
          state: 'cancelled',
          holderRef: 'student:a',
          expiresAt: new Date('2026-05-02T00:00:00Z'),
          targetId: 'copy-1',
        },
      }),
    ).toEqual({ ok: false, reason: 'STALE_RESERVATION' });
    expect(
      planLoanCommit({
        ...facts,
        copyState: 'RESERVED',
        reservation: {
          kind: 'COPY',
          state: 'active',
          holderRef: 'student:a',
          expiresAt: new Date('2026-05-02T00:00:00Z'),
          targetId: 'copy-2',
        },
      }),
    ).toEqual({ ok: false, reason: 'STALE_RESERVATION' });
  });

  it('plans an intent replay only for the same operation, actor and digest', () => {
    const incoming = { operation: 'op', actorId: 'u1', digest: 'd' };
    expect(planIntentReplay(null, incoming)).toEqual({ action: 'EXECUTE' });
    expect(
      planIntentReplay({ ...incoming, actorId: 'u2', resultId: 'r' }, incoming),
    ).toEqual({
      action: 'REJECT',
      reason: 'INTENT_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(
      planIntentReplay(
        { ...incoming, operation: 'other', resultId: 'r' },
        incoming,
      ),
    ).toMatchObject({ action: 'REJECT' });
    expect(planIntentReplay({ ...incoming, resultId: null }, incoming)).toEqual(
      { action: 'REPLAY', resultId: null },
    );
  });

  it('parses a fine policy version strictly and without any default', () => {
    expect(parseFinePolicyVersion(POLICY_ROW)).toMatchObject({
      ok: true,
      policy: {
        policyVersion: '2026-T1',
        currency: 'KES',
        capMinor: 50000,
        appealWindowDays: 7,
        lateAppealRule: 'ACCEPT_FOR_REVIEW',
      },
    });
    expect(parseFinePolicyVersion(null)).toEqual({
      ok: false,
      reasons: ['POLICY_VERSION_REQUIRED'],
    });
    const rejected = parseFinePolicyVersion({
      policy_version: '',
      currency: 'kes',
      cap_minor: -1,
      appeal_window_days: 1.5,
      late_appeal_rule: 'WHATEVER',
      approved_at: 'not-a-date',
      approved_by: '',
    });
    expect(rejected).toEqual({
      ok: false,
      reasons: [
        'POLICY_VERSION_REQUIRED',
        'CURRENCY_INVALID',
        'CAP_INVALID',
        'APPEAL_WINDOW_INVALID',
        'LATE_RULE_INVALID',
        'NOT_APPROVED',
        'APPROVER_REQUIRED',
      ],
    });
    expect(
      parseFinePolicyVersion({
        ...POLICY_ROW,
        approved_at: new Date('2026-01-05'),
      }),
    ).toMatchObject({ ok: true });
  });

  it('formats exact minor units for zero, two and three decimal currencies', () => {
    expect(libraryCurrencyExponent('KES')).toBe(2);
    expect(libraryCurrencyExponent('UGX')).toBe(0);
    expect(libraryCurrencyExponent('TND')).toBe(3);
    expect(libraryCurrencyExponent('not-a-currency')).toBe(2);
    expect(formatMinorUnits(12050, 'KES')).toBe('120.50');
    expect(formatMinorUnits(5, 'KES')).toBe('0.05');
    expect(formatMinorUnits(15000, 'UGX')).toBe('15000');
    expect(formatMinorUnits(1234, 'TND')).toBe('1.234');
    expect(() => formatMinorUnits(1.5, 'KES')).toThrow(RangeError);
  });

  it('counts the appeal window in school-local days and tolerates an unusable zone', () => {
    const assessed = new Date('2026-03-02T10:00:00Z');
    expect(computeAppealWindowEnd(assessed, 'UTC', 0).toISOString()).toBe(
      '2026-03-03T00:00:00.000Z',
    );
    expect(computeAppealWindowEnd(assessed, 'Not/AZone', 1).toISOString()).toBe(
      '2026-03-04T00:00:00.000Z',
    );
    expect(() => computeAppealWindowEnd(assessed, 'UTC', -1)).toThrow(
      RangeError,
    );
  });

  it('classifies overdue purely by calendar day and rejects malformed days', () => {
    expect(classifyOverdue('2026-03-31', '2026-04-02')).toMatchObject({
      overdue: true,
      daysOverdue: 2,
    });
    expect(classifyOverdue('2026-04-02', '2026-03-31')).toMatchObject({
      overdue: false,
      daysOverdue: 0,
    });
    expect(() => classifyOverdue('31/03/2026', '2026-04-02')).toThrow(
      RangeError,
    );
  });

  it('plans retirement and copy registration edge cases', () => {
    expect(
      planCopyRetirement({ custodyState: 'RETIRED', hasOpenLoan: false }),
    ).toEqual({ ok: false, reason: 'ALREADY_RETIRED' });
    expect(
      planCopyRetirement({ custodyState: 'LOST', hasOpenLoan: false }),
    ).toEqual({ ok: true, from: 'LOST', closesLoan: false });
    expect(
      planCopyRegistration({
        callerOrganizationId: 'S1',
        titleOrganizationId: null,
        identifier: 'C-9',
        existingIdentifiers: new Set(),
      }),
    ).toEqual({ ok: false, reason: 'TITLE_NOT_FOUND' });
  });

  it('knows the currencies with zero, three and four minor-unit digits', () => {
    expect(libraryCurrencyExponent('JPY')).toBe(0);
    expect(libraryCurrencyExponent('KWD')).toBe(3);
    expect(libraryCurrencyExponent('CLF')).toBe(4);
    expect(libraryCurrencyExponent('UYW')).toBe(4);
    expect(libraryCurrencyExponent('KES')).toBe(2);
    expect(formatMinorUnits(15, 'CLF')).toBe('0.0015');
  });

  it('refuses a fine amount that is not a positive safe integer, before reading the policy', () => {
    const plan = (minor: number) =>
      planFineAssessment({
        policy: null,
        schoolCurrency: 'KES',
        requestCurrency: 'KES',
        amountMinor: minor,
        source: { kind: 'LOAN', reviewed: true, borrowerSameSchool: true },
        assessedSoFarMinor: 0,
      });
    for (const bad of [0, -1, 12.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN]) {
      expect(plan(bad)).toEqual({
        ok: false,
        status: 422,
        reason: 'AMOUNT_INVALID',
      });
    }
    // A whole amount is judged next, by the policy rather than by the amount.
    expect(plan(1)).toMatchObject({
      ok: false,
      reason: 'NO_APPROVED_POLICY_VERSION',
    });
  });
});

describe('Library policy helper: derived availability, hold ceilings and loss custody', () => {
  it('counts a RESERVED copy whose hold has lapsed as available, never beyond what is reserved', () => {
    const counts = { AVAILABLE: 1, RESERVED: 3, ON_LOAN: 2 };
    expect(deriveTitleAvailability(counts)).toMatchObject({
      available: 1,
      reserved: 3,
      circulating: 6,
    });
    expect(deriveTitleAvailability(counts, 2)).toMatchObject({
      available: 3,
      reserved: 1,
      onLoan: 2,
      circulating: 6,
    });
    // More lapsed holds than reserved copies cannot invent availability.
    expect(deriveTitleAvailability(counts, 99)).toMatchObject({
      available: 4,
      reserved: 0,
    });
    for (const bad of [-1, Number.NaN, 0.9]) {
      expect(deriveTitleAvailability(counts, bad)).toMatchObject({
        available: 1,
        reserved: 3,
      });
    }
  });

  it('bounds how far ahead a hold may end, tighter for self-service, and never invents a default', () => {
    const now = new Date('2026-05-04T08:00:00.000Z');
    const at = (days: number) => new Date(now.getTime() + days * 86_400_000);
    expect(LIBRARY_HOLD_CEILING_DAYS.SELF_SERVICE).toBeLessThan(
      LIBRARY_HOLD_CEILING_DAYS.DESK,
    );
    const plan = (days: number, maxHoldDays?: number) =>
      planReservationTerms({
        kind: 'COPY',
        expiresAt: at(days),
        now,
        maxHoldDays,
      });
    expect(plan(500)).toMatchObject({ ok: true }); // no ceiling passed: not applied
    const self = LIBRARY_HOLD_CEILING_DAYS.SELF_SERVICE;
    expect(plan(self, self)).toMatchObject({ ok: true });
    expect(plan(self + 0.001, self)).toEqual({
      ok: false,
      reason: 'EXPIRY_TOO_FAR',
    });
    expect(
      plan(LIBRARY_HOLD_CEILING_DAYS.DESK, LIBRARY_HOLD_CEILING_DAYS.DESK),
    ).toMatchObject({
      ok: true,
    });
    expect(
      plan(LIBRARY_HOLD_CEILING_DAYS.DESK + 1, LIBRARY_HOLD_CEILING_DAYS.DESK),
    ).toMatchObject({ reason: 'EXPIRY_TOO_FAR' });
    // A hold in the past is refused before the ceiling is looked at.
    expect(plan(-1, self)).toEqual({ ok: false, reason: 'EXPIRY_NOT_FUTURE' });
  });

  it('lets custody follow a corrected loss: only an unloaned copy is restored, only a lossable one is marked lost', () => {
    const plan = (
      priorKind: 'LOST' | 'DAMAGED',
      newKind: 'LOST' | 'DAMAGED',
      copyState: (typeof LIBRARY_CUSTODY_STATES)[number],
      hasOpenLoan = false,
    ) => planLossCustody({ priorKind, newKind, copyState, hasOpenLoan });
    // Confirmation and same-kind corrections move nothing.
    expect(plan('LOST', 'LOST', 'LOST')).toEqual({ action: 'NONE' });
    expect(plan('DAMAGED', 'DAMAGED', 'AVAILABLE')).toEqual({ action: 'NONE' });
    // LOST -> DAMAGED: the copy was not lost.
    expect(plan('LOST', 'DAMAGED', 'LOST')).toEqual({
      action: 'RESTORE',
      event: 'CORRECTION',
      from: 'LOST',
      to: 'AVAILABLE',
    });
    // ... but a copy that is still out on loan is released by its return.
    expect(plan('LOST', 'DAMAGED', 'LOST', true)).toEqual({ action: 'NONE' });
    expect(plan('LOST', 'DAMAGED', 'AVAILABLE')).toEqual({ action: 'NONE' });
    // DAMAGED -> LOST: marked lost by the same transition a first report uses.
    expect(plan('DAMAGED', 'LOST', 'AVAILABLE')).toMatchObject({
      action: 'MARK_LOST',
      event: 'LOSS',
    });
    expect(plan('DAMAGED', 'LOST', 'ON_LOAN', true)).toMatchObject({
      action: 'MARK_LOST',
    });
    expect(plan('DAMAGED', 'LOST', 'LOST')).toEqual({ action: 'NONE' });
    for (const state of ['RESERVED', 'RETIRED'] as const) {
      expect(plan('DAMAGED', 'LOST', state)).toEqual({
        action: 'REFUSE',
        reason: 'COPY_NOT_LOSSABLE',
      });
    }
    // The transition table agrees: the restore is the ONLY CORRECTION edge.
    for (const state of LIBRARY_CUSTODY_STATES) {
      const decided = decideCustodyTransition(
        { state, version: 1 },
        { event: 'CORRECTION', expectedVersion: 1 },
      );
      expect(decided.outcome).toBe(state === 'LOST' ? 'APPLY' : 'REFUSE');
    }
    expect(LIBRARY_CUSTODY_EVENTS).toContain('CORRECTION');
  });
});
