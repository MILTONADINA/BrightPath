// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  AUTHORIZATION_LEAF_TYPE,
  INSTITUTION_OUTCOMES,
  evaluateActivationApplicability,
  evaluateClassificationPromotion,
  evaluateLeafPairing,
  evaluateOperationAccess,
  evaluateOutcomeApproval,
  evaluateThankYouDispatch,
  parseApplicabilityCell,
  replayClassificationAuthority,
  type ThankYouDispatchFacts,
  type GlobalAcCell,
  type OutcomeApproval,
  GLOBAL_AC_CELLS,
  INSTITUTION_TAXONOMY,
} from './graph-institution-model-policy-helper';

describe('graph institution-model policy', () => {
  it('BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET', () => {
    const approvals: OutcomeApproval[] = [
      { outcome: 'registration', scope: 'outcome', status: 'approved' },
    ];
    expect(evaluateOutcomeApproval('registration', approvals).allowed).toBe(
      true,
    );
    for (const outcome of INSTITUTION_OUTCOMES.filter(
      (o) => o !== 'registration',
    )) {
      expect(evaluateOutcomeApproval(outcome, approvals)).toEqual({
        allowed: false,
        refusal: 'outcome_not_approved',
      });
    }
    // A family-scoped approval is an inheritance attempt and is refused.
    const family: OutcomeApproval[] = [
      { outcome: 'university', scope: 'family', status: 'approved' },
    ];
    expect(evaluateOutcomeApproval('research', family)).toEqual({
      allowed: false,
      refusal: 'family_inheritance_refused',
    });
    // A revoked exact approval no longer allows the outcome.
    const revoked: OutcomeApproval[] = [
      { outcome: 'registration', scope: 'outcome', status: 'revoked' },
    ];
    expect(evaluateOutcomeApproval('registration', revoked).allowed).toBe(
      false,
    );
  });

  it('BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence', () => {
    const sketch = evaluateClassificationPromotion({
      claimId: 'table-sketch-1',
      sourceClass: 'sketch',
      sourceTrace: ['BLUEPRINT.md#attendance-sketch'],
      requestedStatus: 'implemented',
      matrixEvidenceRef: 'matrix-1',
    });
    expect(sketch).toMatchObject({
      allowed: false,
      refusal: 'sketch_cannot_be_promoted',
      sourceTrace: ['BLUEPRINT.md#attendance-sketch'],
    });

    const candidateNoEvidence = evaluateClassificationPromotion({
      claimId: 'cand-1',
      sourceClass: 'candidate',
      sourceTrace: ['BLUEPRINT.md#BP-CAND-0494'],
      requestedStatus: 'approved',
      matrixEvidenceRef: null,
    });
    expect(candidateNoEvidence).toMatchObject({
      allowed: false,
      refusal: 'matrix_evidence_required',
    });

    const candidateWithEvidence = evaluateClassificationPromotion({
      claimId: 'cand-1',
      sourceClass: 'candidate',
      sourceTrace: ['BLUEPRINT.md#BP-CAND-0494'],
      requestedStatus: 'approved',
      matrixEvidenceRef: 'matrix-0494',
    });
    expect(candidateWithEvidence.allowed).toBe(true);

    // Replay re-checks stored promotions and keeps the trace of each refusal.
    const replay = replayClassificationAuthority([
      {
        claimId: 'table-sketch-1',
        sourceClass: 'sketch',
        sourceTrace: ['BLUEPRINT.md#attendance-sketch'],
        requestedStatus: 'implemented',
      },
      {
        claimId: 'example-1',
        sourceClass: 'example',
        sourceTrace: ['BLUEPRINT.md#example'],
        requestedStatus: 'approved',
        matrixEvidenceRef: 'matrix-x',
      },
      { claimId: 'stored-only', sourceClass: 'sketch', sourceTrace: ['s'] },
    ]);
    expect(replay.map((r) => [r.claimId, r.refusal])).toEqual([
      ['table-sketch-1', 'sketch_cannot_be_promoted'],
      ['example-1', 'example_is_not_authority'],
    ]);
    expect(replay[0].sourceTrace).toEqual(['BLUEPRINT.md#attendance-sketch']);

    // A claim without any source trace is refused even when only stored.
    expect(
      evaluateClassificationPromotion({
        claimId: 'untraced',
        sourceClass: 'normative',
        sourceTrace: [],
      }).refusal,
    ).toBe('source_trace_missing');
  });

  it('BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing', () => {
    const operation = 'institution.research.read';
    // Admitted only by the profile; taxonomy never changes the verdict.
    for (const taxonomy of INSTITUTION_TAXONOMY) {
      expect(
        evaluateOperationAccess({
          operation,
          taxonomy,
          admittedOperations: [],
          dependencies: [],
        }),
      ).toEqual({ allowed: false, refusal: 'operation_not_admitted' });
    }
    // Admitted operation whose dependency is not admitted is still denied.
    expect(
      evaluateOperationAccess({
        operation,
        taxonomy: 'university',
        admittedOperations: [operation],
        dependencies: ['institution.research.enrol'],
      }),
    ).toEqual({ allowed: false, refusal: 'dependency_not_admitted' });
    // With the operation and all dependencies admitted, every taxonomy is allowed.
    for (const taxonomy of INSTITUTION_TAXONOMY) {
      expect(
        evaluateOperationAccess({
          operation,
          taxonomy,
          admittedOperations: [operation],
          dependencies: [],
        }).allowed,
      ).toBe(true);
    }
  });

  it('BP-BLUEPRINT-0496-AC-001: A university is still one school leaf', () => {
    expect(AUTHORIZATION_LEAF_TYPE).toBe('school');
    expect(
      evaluateLeafPairing({ organizationType: 'school', pairedSchoolRows: 1 }),
    ).toEqual({ allowed: true, refusal: null });
    // A new leaf type (for example "university") is refused as LEAF_TYPE_INVALID.
    expect(
      evaluateLeafPairing({
        organizationType: 'university',
        pairedSchoolRows: 1,
      }),
    ).toEqual({ allowed: false, refusal: 'LEAF_TYPE_INVALID' });
    // Exactly one same-tenant schools row must be paired.
    expect(
      evaluateLeafPairing({ organizationType: 'school', pairedSchoolRows: 0 })
        .refusal,
    ).toBe('pairing_not_one_to_one');
    expect(
      evaluateLeafPairing({ organizationType: 'school', pairedSchoolRows: 2 })
        .refusal,
    ).toBe('pairing_not_one_to_one');
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you', () => {
    const base: ThankYouDispatchFacts = {
      consentGranted: true,
      consentPurposeId: 'thank_you',
      consentChannel: 'sms',
      queuedPurposeId: 'thank_you',
      queuedChannel: 'sms',
      purposeEnabled: true,
      channelEnabled: true,
      queuedRecipientId: 'donor-1',
      currentRecipientId: 'donor-1',
      bodyFields: ['school_name'],
      necessityApproved: false,
      deliveryMode: 'provider',
      claimsProviderConfirmation: false,
    };
    expect(evaluateThankYouDispatch(base)).toEqual({
      allowed: true,
      refusal: null,
    });
    expect(
      evaluateThankYouDispatch({ ...base, consentGranted: false }).refusal,
    ).toBe('consent_withdrawn');
    expect(
      evaluateThankYouDispatch({ ...base, currentRecipientId: 'donor-2' })
        .refusal,
    ).toBe('recipient_changed');
    // Contribution amount or purpose needs separately approved necessity.
    expect(
      evaluateThankYouDispatch({ ...base, bodyFields: ['amount'] }).refusal,
    ).toBe('disclosure_not_approved');
    expect(
      evaluateThankYouDispatch({
        ...base,
        bodyFields: ['amount'],
        necessityApproved: true,
      }).allowed,
    ).toBe(true);
    // A manual receipt never impersonates provider confirmation.
    expect(
      evaluateThankYouDispatch({
        ...base,
        deliveryMode: 'manual_receipt',
        claimsProviderConfirmation: true,
      }).refusal,
    ).toBe('manual_receipt_not_provider_confirmation');
  });

  it('FR-021: a row is activatable only when every BP-GLOBAL-AC-001..012 cell is APPLIES with evidence or N/A with a receipt', () => {
    // Register state for BP-BLUEPRINT-0493-001: PENDING in 001..012, APPLIES in 013.
    const pendingRow: Partial<Record<GlobalAcCell, string>> = {};
    for (const cell of GLOBAL_AC_CELLS) {
      pendingRow[cell] = 'PENDING';
    }
    const blocked = evaluateActivationApplicability(pendingRow);
    expect(blocked.activatable).toBe(false);
    expect(blocked.blockers).toHaveLength(GLOBAL_AC_CELLS.length);
    expect(blocked.blockers.every((b) => b.reason === 'PENDING')).toBe(true);

    // APPLIES without an evidence reference is not discharged.
    expect(parseApplicabilityCell('APPLIES')).toEqual({
      kind: 'applies',
      evidenceRef: null,
    });
    // N/A without a decision receipt is refused; a bare N/A never passes.
    expect(parseApplicabilityCell('N/A')).toEqual({
      kind: 'na',
      decisionReceiptRef: null,
    });
    expect(parseApplicabilityCell('N/A:decision-r-1')).toEqual({
      kind: 'na',
      decisionReceiptRef: 'decision-r-1',
    });

    const dischargedRow: Partial<Record<GlobalAcCell, string>> = {};
    for (const cell of GLOBAL_AC_CELLS) {
      dischargedRow[cell] = 'N/A:decision-r-1';
    }
    expect(evaluateActivationApplicability(dischargedRow)).toEqual({
      activatable: true,
      blockers: [],
    });

    const missingOne: Partial<Record<GlobalAcCell, string>> = {
      ...dischargedRow,
      BP_GLOBAL_AC_007: undefined,
    };
    expect(evaluateActivationApplicability(missingOne).blockers).toEqual([
      { cell: 'BP_GLOBAL_AC_007', reason: 'MISSING' },
    ]);
  });
});
