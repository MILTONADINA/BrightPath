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
  deriveServerAudience,
  effectiveMerchantBinding,
  evaluateAppointment,
  evaluateCertificationBinding,
  evaluateCompetencyResult,
  evaluateCurriculumGrade,
  evaluateDepartmentStructure,
  evaluateDispatchAuthority,
  evaluateGuardianAccess,
  evaluateMerchantBindingApproval,
  evaluateNetworkScopeRequest,
  evaluateOfficeDependentAction,
  evaluatePaymentInitiation,
  evaluateReferenceRewrite,
  evaluateRegistrationReadiness,
  evaluateScopedRecordAccess,
  evaluateStaffAssignment,
  evaluateStructureDraft,
  evaluateStructurePublication,
  evaluateSubjectPolicy,
  exposeNetworkScopes,
  identityForReconciliation,
  isAssignmentCurrent,
  recheckAudienceMember,
  scopedRecordWhere,
  type AccreditorVocabularyFacts,
  type AppointmentFacts,
  type CertificationCompositionFacts,
  type CertificationRuleFacts,
  type ConsentFacts,
  type CurriculumRuleFacts,
  type DepartmentStructureFacts,
  type MerchantBindingApprovalFacts,
  type MerchantBindingStateFacts,
  type NetworkScopeGrant,
  type RegistrationReadinessFacts,
  type ScopedRecordRequest,
  type StaffAssignmentFacts,
  type StructureDraftFacts,
  type VerifiedMerchantIdentity,
} from './graph-institution-model-policy-helper';
import type { PolicyVersionFacts } from '../organization/organization-institution-policy-resolver.helper';
import { PREPARATION_ONLY_LABEL } from '../university/dto/university-professional-registration.dto';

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

  it('BP-BLUEPRINT-0497-AC-001: Policy follows the subject, not the institution type', () => {
    const at = new Date('2026-06-01T00:00:00Z');
    const policy: PolicyVersionFacts = {
      version_no: 3,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
      age_policy: { age_of_majority_years: 18 },
      guardian_policy: {
        minor_requires_guardian: true,
        adult_guardian_access: 'explicit_grant_only',
      },
      attendance_policy: {
        attendance_mode: 'per_session',
        notify_guardian_of_minor_absence: true,
      },
    };
    const enrolled = { kind: 'student', active: true };
    const minorInTertiary = {
      dateOfBirth: new Date('2009-09-01T00:00:00Z'),
      relationship: enrolled,
      guardianGrant: { active: true },
    };
    const adultInSchool = {
      dateOfBirth: new Date('2006-01-01T00:00:00Z'),
      relationship: enrolled,
      guardianGrant: null,
    };
    expect(evaluateSubjectPolicy([policy], minorInTertiary, at)).toMatchObject({
      allowed: true,
      refusal: null,
      resolution: {
        resolved: true,
        policy_version_no: 3,
        is_minor: true,
        guardian_required: true,
        guardian_access: 'allowed',
        notify_guardian_of_absence: true,
      },
    });
    expect(
      evaluateSubjectPolicy([policy], adultInSchool, at).resolution,
    ).toMatchObject({
      resolved: true,
      is_minor: false,
      guardian_required: false,
      notify_guardian_of_absence: false,
    });
    expect(evaluateGuardianAccess([policy], adultInSchool, at)).toEqual({
      allowed: false,
      refusal: 'guardian_access_denied',
    });
    expect(evaluateGuardianAccess([policy], minorInTertiary, at)).toEqual({
      allowed: true,
      refusal: null,
    });
    // No institution-type input exists: policies, subject and instant only.
    expect(evaluateSubjectPolicy.length).toBe(3);
    // No current relationship or no effective policy resolves nothing.
    expect(
      evaluateSubjectPolicy(
        [policy],
        {
          ...minorInTertiary,
          relationship: { kind: 'student', active: false },
        },
        at,
      ).refusal,
    ).toBe('no_current_relationship');
    expect(evaluateSubjectPolicy([], minorInTertiary, at).refusal).toBe(
      'no_effective_policy',
    );
    expect(
      evaluateSubjectPolicy(
        [policy],
        { ...adultInSchool, dateOfBirth: null },
        at,
      ).refusal,
    ).toBe('age_unknown');
  });

  it('BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies', () => {
    const vocabA: AccreditorVocabularyFacts = {
      accreditorId: 'accreditor-a',
      versionId: 'vocab-a-1',
      competencies: [
        { code: 'A1', status: 'active' },
        { code: 'A0', status: 'retired' },
      ],
      resultTerms: ['meets', 'below'],
    };
    const vocabB: AccreditorVocabularyFacts = {
      accreditorId: 'accreditor-b',
      versionId: 'vocab-b-1',
      competencies: [{ code: 'B1', status: 'active' }],
      resultTerms: ['awarded', 'withheld'],
    };
    expect(
      evaluateCompetencyResult({
        vocabulary: vocabA,
        isNewAssessment: true,
        competencyCode: 'A1',
        evidenceTerm: 'meets',
      }),
    ).toEqual({
      allowed: true,
      refusal: null,
      resultTerm: 'meets',
      accreditorId: 'accreditor-a',
      vocabularyVersionId: 'vocab-a-1',
    });
    expect(
      evaluateCompetencyResult({
        vocabulary: vocabB,
        isNewAssessment: true,
        competencyCode: 'B1',
        evidenceTerm: 'awarded',
      }).vocabularyVersionId,
    ).toBe('vocab-b-1');
    // B's term is not a term of A's version: no shared vocabulary.
    expect(
      evaluateCompetencyResult({
        vocabulary: vocabA,
        isNewAssessment: true,
        competencyCode: 'A1',
        evidenceTerm: 'awarded',
      }).refusal,
    ).toBe('term_not_in_vocabulary');
    // Missing evidence is never translated into a pass label.
    for (const evidenceTerm of [null, undefined, '  ']) {
      expect(
        evaluateCompetencyResult({
          vocabulary: vocabB,
          isNewAssessment: true,
          competencyCode: 'B1',
          evidenceTerm,
        }),
      ).toMatchObject({
        allowed: false,
        refusal: 'evidence_missing',
        resultTerm: null,
      });
    }
    // An assessment recorded under A's exact version is never re-read under B.
    expect(
      evaluateCompetencyResult({
        vocabulary: vocabB,
        recordedUnder: { accreditorId: 'accreditor-a', versionId: 'vocab-a-1' },
        isNewAssessment: false,
        competencyCode: 'B1',
        evidenceTerm: 'awarded',
      }).refusal,
    ).toBe('vocabulary_version_mismatch');
    // A retired competency stays on its recorded version but not on new ones.
    expect(
      evaluateCompetencyResult({
        vocabulary: vocabA,
        recordedUnder: { accreditorId: 'accreditor-a', versionId: 'vocab-a-1' },
        isNewAssessment: false,
        competencyCode: 'A0',
        evidenceTerm: 'below',
      }).allowed,
    ).toBe(true);
    expect(
      evaluateCompetencyResult({
        vocabulary: vocabA,
        isNewAssessment: true,
        competencyCode: 'A0',
        evidenceTerm: 'below',
      }).refusal,
    ).toBe('competency_retired');
    expect(
      evaluateCompetencyResult({
        vocabulary: null,
        isNewAssessment: true,
        competencyCode: 'A1',
        evidenceTerm: 'meets',
      }).refusal,
    ).toBe('vocabulary_not_selected');
  });

  it('BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default', () => {
    const anyOf: CertificationCompositionFacts = {
      operator: 'any_of',
      components: [{ evidence: 'practical' }, { evidence: 'theory' }],
      awardTerm: 'certified',
      notAwardedTerm: 'not_certified',
    };
    const rule: CertificationRuleFacts = {
      id: 'cert-rule-1',
      regulatorAuthorityVersionId: 'regulator-gh-v1',
      accreditorVocabularyVersionId: 'vocab-1',
      composition: anyOf,
    };
    const selected = {
      selectedRegulatorVersionId: 'regulator-gh-v1',
      selectedVocabularyVersionId: 'vocab-1',
    };
    const decided = evaluateCertificationBinding({
      rule,
      ...selected,
      componentResults: { practical: 'satisfied', theory: 'not_satisfied' },
    });
    expect(decided).toMatchObject({
      allowed: true,
      outcome: 'awarded',
      resultTerm: 'certified',
      certificationRuleVersionId: 'cert-rule-1',
      regulatorAuthorityVersionId: 'regulator-gh-v1',
    });
    // The old hard-coded "theory AND practical competent" rule would refuse this.
    expect(JSON.stringify(decided)).not.toMatch(/NITA|competent/i);

    const results = { practical: 'satisfied', theory: 'satisfied' } as const;
    expect(
      evaluateCertificationBinding({
        rule: null,
        ...selected,
        componentResults: results,
      }).refusal,
    ).toBe('certification_rule_not_selected');
    expect(
      evaluateCertificationBinding({
        rule,
        selectedRegulatorVersionId: null,
        selectedVocabularyVersionId: 'vocab-1',
        componentResults: results,
      }).refusal,
    ).toBe('regulator_not_selected');
    expect(
      evaluateCertificationBinding({
        rule,
        selectedRegulatorVersionId: 'regulator-nita-default',
        selectedVocabularyVersionId: 'vocab-1',
        componentResults: results,
      }).refusal,
    ).toBe('regulator_mismatch');
    expect(
      evaluateCertificationBinding({
        rule,
        selectedRegulatorVersionId: 'regulator-gh-v1',
        selectedVocabularyVersionId: 'vocab-other',
        componentResults: results,
      }).refusal,
    ).toBe('vocabulary_mismatch');
    expect(
      evaluateCertificationBinding({
        rule: { ...rule, composition: null },
        ...selected,
        componentResults: results,
      }).refusal,
    ).toBe('composition_missing');

    // The selected version's own all_of rule: missing evidence is no label.
    const allOfRule = {
      ...rule,
      composition: { ...anyOf, operator: 'all_of' as const },
    };
    expect(
      evaluateCertificationBinding({
        rule: allOfRule,
        ...selected,
        componentResults: { practical: 'satisfied' },
      }),
    ).toMatchObject({
      outcome: 'evidence_missing',
      resultTerm: null,
      missingEvidence: ['theory'],
    });
    expect(
      evaluateCertificationBinding({
        rule: allOfRule,
        ...selected,
        componentResults: { practical: 'satisfied', theory: 'not_satisfied' },
      }),
    ).toMatchObject({ outcome: 'not_awarded', resultTerm: 'not_certified' });
  });

  it('BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules', () => {
    const rule: CurriculumRuleFacts = {
      id: 'curriculum-v2',
      programmeId: 'programme-18-months',
      duration: { value: '18', unit: 'months' },
      grading: {
        scaleName: 'Fixture three-band scale',
        bands: [
          { label: 'D', minimum: '0', maximum: '44.99', passing: false },
          { label: 'C', minimum: '45', maximum: '59.99', passing: true },
          { label: 'A', minimum: '60', maximum: '100', passing: true },
        ],
      },
    };
    const request = {
      selected: rule,
      programmeId: 'programme-18-months',
      score: '46',
    };
    expect(evaluateCurriculumGrade(request)).toEqual({
      allowed: true,
      refusal: null,
      curriculumRuleVersionId: 'curriculum-v2',
      scaleName: 'Fixture three-band scale',
      label: 'C',
      passing: true,
    });
    expect(
      evaluateCurriculumGrade({ ...request, score: '44.99' }).passing,
    ).toBe(false);
    // No rule, another programme's rule or an incomplete rule never falls back.
    expect(
      evaluateCurriculumGrade({ ...request, selected: null }).refusal,
    ).toBe('curriculum_rule_not_selected');
    expect(
      evaluateCurriculumGrade({ ...request, programmeId: 'programme-example' })
        .refusal,
    ).toBe('rule_programme_mismatch');
    expect(
      evaluateCurriculumGrade({
        ...request,
        selected: { ...rule, duration: null },
      }).refusal,
    ).toBe('rule_incomplete');
    expect(
      evaluateCurriculumGrade({
        ...request,
        selected: { ...rule, grading: null },
      }).refusal,
    ).toBe('rule_incomplete');
    expect(evaluateCurriculumGrade({ ...request, score: '101' }).refusal).toBe(
      'score_outside_scale',
    );
    expect(
      evaluateCurriculumGrade({ ...request, score: 'not-a-number' }).refusal,
    ).toBe('score_invalid');
  });

  it('BP-BLUEPRINT-0501-AC-001: A group-root admin without a leaf grant sees only authorized scopes', () => {
    const rows = [
      { organization_id: 'leaf-a', currency: 'KES' },
      { organization_id: 'leaf-a', currency: 'UGX' },
      { organization_id: 'leaf-b', currency: 'KES' },
      { organization_id: 'group-root', currency: 'KES' },
    ];
    const grant = (leafIds: string[]): NetworkScopeGrant => ({
      groupRootIds: ['group-root'],
      authorizedLeafIds: leafIds,
    });
    expect(exposeNetworkScopes(rows, grant([]))).toEqual([]);
    // A grant row on the group root is never an operational scope.
    expect(exposeNetworkScopes(rows, grant(['group-root']))).toEqual([]);
    expect(exposeNetworkScopes(rows, grant(['leaf-a']))).toEqual([
      rows[0],
      rows[1],
    ]);
    expect(
      exposeNetworkScopes(rows, {
        ...grant(['leaf-a']),
        authorizedCurrencies: ['KES'],
      }),
    ).toEqual([rows[0]]);
    expect(
      evaluateNetworkScopeRequest('group-root', grant(['leaf-a'])),
    ).toEqual({
      allowed: false,
      refusal: 'group_root_not_operational',
    });
    expect(
      evaluateNetworkScopeRequest('leaf-b', grant(['leaf-a'])).refusal,
    ).toBe('leaf_not_authorized');
    expect(
      evaluateNetworkScopeRequest('leaf-a', grant(['leaf-a'])).allowed,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation', () => {
    const at = new Date('2026-06-01T00:00:00Z');
    const compose = 'institution-model.communication.compose';
    const assignments: StaffAssignmentFacts[] = [
      {
        organizationId: 'school-a',
        operationId: compose,
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
        effectiveTo: null,
        revokedAt: new Date('2026-05-01T00:00:00Z'),
      },
      {
        organizationId: 'school-b',
        operationId: compose,
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
        effectiveTo: null,
        revokedAt: null,
      },
    ];
    const ask = (organizationId: string, operationId = compose) =>
      evaluateStaffAssignment({ assignments, organizationId, operationId, at });
    expect(ask('school-a')).toEqual({
      allowed: false,
      refusal: 'assignment_not_current',
    });
    expect(ask('school-b')).toEqual({ allowed: true, refusal: null });
    expect(
      ask('school-b', 'institution-model.communication.dispatch').allowed,
    ).toBe(false);
    expect(ask('school-c').allowed).toBe(false);
    // Directory presence alone (no assignment row) permits nothing.
    expect(
      evaluateStaffAssignment({
        assignments: [],
        organizationId: 'school-b',
        operationId: compose,
        at,
      }).allowed,
    ).toBe(false);
    expect(
      evaluateStaffAssignment({
        assignments,
        organizationId: 'group-root',
        operationId: compose,
        at,
        groupRootIds: ['group-root'],
      }).refusal,
    ).toBe('group_root_not_operational');
    // Effective dating: an ended or not-yet-started window is not current.
    expect(
      isAssignmentCurrent({ ...assignments[1], effectiveTo: at }, at),
    ).toBe(false);
    expect(
      isAssignmentCurrent(
        { ...assignments[1], effectiveFrom: new Date('2026-07-01T00:00:00Z') },
        at,
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001: The server derives the audience and rechecks authority before dispatch', () => {
    const consent = (
      id: string,
      organizationId: string,
      recipientId: string | null,
      extra: Partial<ConsentFacts> = {},
    ): ConsentFacts => ({
      consentId: id,
      organizationId,
      subjectId: `subject-${id}`,
      recipientId,
      purposeId: 'term-news',
      channel: 'sms',
      consentGranted: true,
      purposeEnabled: true,
      channelEnabled: true,
      ...extra,
    });
    const consents = [
      consent('c1', 'leaf-a', 'r1'),
      consent('c2', 'leaf-b', 'r2'),
      consent('c3', 'leaf-c', 'r3'),
      consent('c4', 'leaf-a', 'r4', { consentGranted: false }),
      consent('c5', 'leaf-a', null),
      consent('c6', 'leaf-a', 'r6', { channel: 'email' }),
    ];
    const request = {
      clientSuppliedRecipients: false,
      authorizedLeafIds: ['leaf-a', 'leaf-b'],
      purposeId: 'term-news',
      channel: 'sms',
      consents,
    };
    const derived = deriveServerAudience(request);
    expect(derived.audience.map((a) => a.recipientId)).toEqual(['r1', 'r2']);
    // A leaf removed before queueing drops its recipients.
    expect(
      deriveServerAudience({
        ...request,
        authorizedLeafIds: ['leaf-a'],
      }).audience.map((a) => a.recipientId),
    ).toEqual(['r1']);
    // Substituted client recipient ids are refused, not merged.
    expect(
      deriveServerAudience({ ...request, clientSuppliedRecipients: true }),
    ).toEqual({
      allowed: false,
      refusal: 'client_recipients_not_accepted',
      audience: [],
    });
    // Compose and dispatch are separate; a later authority change is rechecked.
    const ok = {
      compositionLeafId: 'leaf-a',
      dispatcherGrantedLeafIds: ['leaf-a'],
      dispatcherAssignmentCurrent: true,
      authorAssignmentCurrent: true,
      contentDigestMatches: true,
    };
    expect(evaluateDispatchAuthority(ok)).toEqual({
      allowed: true,
      refusal: null,
    });
    expect(
      evaluateDispatchAuthority({ ...ok, authorAssignmentCurrent: false })
        .refusal,
    ).toBe('author_not_current');
    expect(
      evaluateDispatchAuthority({ ...ok, dispatcherGrantedLeafIds: ['leaf-b'] })
        .refusal,
    ).toBe('dispatcher_not_granted');
    expect(
      evaluateDispatchAuthority({ ...ok, dispatcherAssignmentCurrent: false })
        .refusal,
    ).toBe('dispatcher_assignment_not_current');
    expect(
      evaluateDispatchAuthority({ ...ok, contentDigestMatches: false }).refusal,
    ).toBe('content_altered');
    // Each recipient is rechecked against the consent as it is now.
    const member = derived.audience[0];
    expect(
      recheckAudienceMember(member, consents[0], 'term-news', 'sms'),
    ).toEqual({
      allowed: true,
      refusal: null,
    });
    expect(
      recheckAudienceMember(
        member,
        { ...consents[0], recipientId: 'r9' },
        'term-news',
        'sms',
      ).refusal,
    ).toBe('recipient_changed');
    expect(
      recheckAudienceMember(member, null, 'term-news', 'sms').refusal,
    ).toBe('consent_withdrawn');
    expect(
      recheckAudienceMember(
        member,
        { ...consents[0], channelEnabled: false },
        'term-news',
        'sms',
      ).refusal,
    ).toBe('purpose_or_channel_disabled');
  });

  it('BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001: Only the reviewed merchant binding becomes effective', () => {
    const proposed = {
      state: 'proposed' as const,
      revoked: false,
      proposedBy: 'maker',
      bindingDigest: 'digest-reviewed',
      digestIntact: true,
    };
    const facts: MerchantBindingApprovalFacts = {
      authoritySource: 'merchant_binding_capability',
      approverGranted: true,
      approverId: 'approver',
      providerOperationAdmitted: true,
      binding: proposed,
      reviewedDigest: 'digest-reviewed',
      ownerVerified: true,
      ownerVerificationRef: 'owner-evidence-1',
    };
    expect(evaluateMerchantBindingApproval(facts)).toEqual({
      allowed: true,
      refusal: null,
    });
    // Substituted account, environment or leaf changes the digest.
    expect(
      evaluateMerchantBindingApproval({
        ...facts,
        binding: { ...proposed, bindingDigest: 'digest-substitute' },
      }).refusal,
    ).toBe('binding_substituted');
    expect(
      evaluateMerchantBindingApproval({
        ...facts,
        binding: { ...proposed, digestIntact: false },
      }).refusal,
    ).toBe('binding_substituted');
    // Revocation raced before activation wins.
    expect(
      evaluateMerchantBindingApproval({
        ...facts,
        binding: { ...proposed, state: 'revoked', revoked: true },
      }).refusal,
    ).toBe('binding_not_proposed');
    expect(
      evaluateMerchantBindingApproval({ ...facts, approverId: 'maker' })
        .refusal,
    ).toBe('self_approval');
    // No provider or banking ownership fact is assumed.
    expect(
      evaluateMerchantBindingApproval({ ...facts, ownerVerified: false })
        .refusal,
    ).toBe('owner_unverified');
    expect(
      evaluateMerchantBindingApproval({ ...facts, ownerVerificationRef: null })
        .refusal,
    ).toBe('owner_unverified');
    expect(
      evaluateMerchantBindingApproval({
        ...facts,
        providerOperationAdmitted: false,
      }).refusal,
    ).toBe('provider_operation_not_admitted');
    // Exactly one effective binding; ambiguity or a broken digest is none.
    const at = new Date('2026-06-01T00:00:00Z');
    const active: MerchantBindingStateFacts = {
      id: 'binding-2',
      providerOperationId: 'sandbox.collect',
      state: 'active',
      revokedAt: null,
      effectiveFrom: new Date('2026-05-01T00:00:00Z'),
      effectiveTo: null,
      digestIntact: true,
    };
    const superseded: MerchantBindingStateFacts = {
      ...active,
      id: 'binding-1',
      state: 'superseded',
      effectiveTo: new Date('2026-05-01T00:00:00Z'),
    };
    expect(
      effectiveMerchantBinding([superseded, active], 'sandbox.collect', at)?.id,
    ).toBe('binding-2');
    expect(
      effectiveMerchantBinding(
        [active, { ...active, id: 'binding-3' }],
        'sandbox.collect',
        at,
      ),
    ).toBeNull();
    expect(
      effectiveMerchantBinding(
        [{ ...active, digestIntact: false }],
        'sandbox.collect',
        at,
      ),
    ).toBeNull();
    expect(effectiveMerchantBinding([active], 'sandbox.refund', at)).toBeNull();
  });

  it('BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant', () => {
    const at = new Date('2026-06-01T00:00:00Z');
    const identity: VerifiedMerchantIdentity = {
      bindingId: 'binding-1',
      organizationId: 'leaf-a',
      providerOperationId: 'sandbox.collect',
      environment: 'sandbox',
      merchantOwnerRef: 'owner-001',
      merchantAccountRef: 'acct-11112222',
      bindingDigest: 'digest-1',
    };
    const binding = {
      ...identity,
      state: 'active' as const,
      revokedAt: null,
      effectiveFrom: new Date('2026-05-01T00:00:00Z'),
      effectiveTo: null,
      digestIntact: true,
    };
    const request = {
      organizationId: 'leaf-a',
      bindingId: 'binding-1',
      providerOperationId: 'sandbox.collect',
      environment: 'sandbox',
      merchantAccountRef: 'acct-11112222',
    };
    const ok = evaluatePaymentInitiation({
      organizationIsLeaf: true,
      binding,
      request,
      at,
    });
    expect(ok).toEqual({ allowed: true, refusal: null, identity });

    const denied = (
      over: Partial<Parameters<typeof evaluatePaymentInitiation>[0]>,
    ) =>
      evaluatePaymentInitiation({
        organizationIsLeaf: true,
        binding,
        request,
        at,
        ...over,
      }).refusal;
    expect(
      denied({
        organizationIsLeaf: false,
        request: { ...request, organizationId: 'group-root' },
      }),
    ).toBe('not_a_leaf');
    expect(
      denied({
        binding: null,
        request: { ...request, organizationId: 'leaf-b' },
      }),
    ).toBe('binding_not_in_leaf');
    expect(denied({ request: { ...request, organizationId: 'leaf-b' } })).toBe(
      'binding_not_in_leaf',
    );
    expect(
      denied({ request: { ...request, merchantAccountRef: 'acct-99998888' } }),
    ).toBe('account_mismatch');
    expect(denied({ request: { ...request, environment: 'production' } })).toBe(
      'environment_mismatch',
    );
    expect(
      denied({
        request: { ...request, providerOperationId: 'sandbox.refund' },
      }),
    ).toBe('operation_mismatch');
    expect(
      denied({
        binding: {
          ...binding,
          state: 'revoked',
          revokedAt: new Date('2026-05-20'),
        },
      }),
    ).toBe('binding_not_active');
    expect(denied({ binding: { ...binding, digestIntact: false } })).toBe(
      'digest_mismatch',
    );

    // An existing indeterminate effect keeps its original merchant identity.
    const kept = identityForReconciliation(identity);
    expect(kept).toEqual(identity);
    expect(Object.isFrozen(kept)).toBe(true);

    // A staff assignment or network label cannot authorize the binding.
    for (const authoritySource of [
      'staff_assignment',
      'network_label',
    ] as const) {
      expect(
        evaluateMerchantBindingApproval({
          authoritySource,
          approverGranted: true,
          approverId: 'approver',
          providerOperationAdmitted: true,
          binding: {
            state: 'proposed',
            revoked: false,
            proposedBy: 'maker',
            bindingDigest: 'digest-1',
            digestIntact: true,
          },
          reviewedDigest: 'digest-1',
          ownerVerified: true,
          ownerVerificationRef: 'owner-evidence-1',
        }).refusal,
      ).toBe('authority_not_merchant_capability');
    }
  });

  it('BP-BLUEPRINT-0502-AC-001: Correct tenant but another school or resource is denied', () => {
    const request: ScopedRecordRequest = {
      caller: { tenantId: 'tenant-1', leafIds: ['school-a'] },
      groupRootIds: ['group-root'],
      operation: 'tertiary.faculty.read',
      grantedOperations: ['tertiary.faculty.read'],
      requestedResourceId: 'faculty-1',
      record: {
        tenantId: 'tenant-1',
        organizationId: 'school-b',
        resourceId: 'faculty-1',
      },
    };
    const inA = {
      tenantId: 'tenant-1',
      organizationId: 'school-a',
      resourceId: 'faculty-1',
    };
    expect(evaluateScopedRecordAccess(request)).toEqual({
      allowed: false,
      refusal: 'leaf_not_in_scope',
    });
    expect(evaluateScopedRecordAccess({ ...request, record: inA })).toEqual({
      allowed: true,
      refusal: null,
    });
    expect(
      evaluateScopedRecordAccess({
        ...request,
        record: { ...inA, tenantId: 'tenant-2' },
      }).refusal,
    ).toBe('tenant_mismatch');
    expect(
      evaluateScopedRecordAccess({
        ...request,
        record: { ...inA, resourceId: 'faculty-2' },
      }).refusal,
    ).toBe('resource_mismatch');
    expect(
      evaluateScopedRecordAccess({ ...request, record: null }).refusal,
    ).toBe('record_not_found');
    expect(
      evaluateScopedRecordAccess({
        ...request,
        record: inA,
        grantedOperations: [],
      }).refusal,
    ).toBe('operation_not_granted');
    expect(
      evaluateScopedRecordAccess({
        ...request,
        record: inA,
        caller: { tenantId: 'tenant-1', leafIds: ['group-root'] },
      }).refusal,
    ).toBe('no_leaf_scope');
    // The service-role where clause names tenant, explicit leaves and resource.
    expect(
      scopedRecordWhere('tenant-1', ['school-a', 'group-root'], 'faculty-1', [
        'group-root',
      ]),
    ).toEqual({
      id: 'faculty-1',
      tenant_id: 'tenant-1',
      organization_id: { in: ['school-a'] },
    });
    expect(scopedRecordWhere('tenant-1', [], 'faculty-1')).toBeNull();
  });

  it('BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing', () => {
    const base: StructureDraftFacts = {
      tenantId: 'tenant-1',
      scopeOrganizationId: 'school-a',
      scopeIsOperationalLeaf: true,
      unit: { tenantId: 'tenant-1', organizationId: 'school-a' },
      priorIntent: null,
      requestDigest: 'digest-1',
      baseVersionId: null,
      head: null,
    };
    expect(evaluateStructureDraft(base)).toEqual({
      allowed: true,
      refusal: null,
      action: 'create',
      versionNo: 1,
      supersedesId: null,
      publicationState: 'draft',
      authorityEffect: 'none',
      rewritesPublishedReferences: false,
    });
    // Retry after response loss returns the same draft.
    const prior = { digest: 'digest-1', versionId: 'version-1', versionNo: 1 };
    expect(
      evaluateStructureDraft({
        ...base,
        priorIntent: prior,
        head: { id: 'version-1', versionNo: 1 },
      }),
    ).toMatchObject({ allowed: true, action: 'replay', versionNo: 1 });
    expect(
      evaluateStructureDraft({
        ...base,
        priorIntent: { ...prior, digest: 'digest-other' },
      }).refusal,
    ).toBe('intent_conflict');
    // Cross-tenant, cross-leaf and group-root scope refuse.
    expect(
      evaluateStructureDraft({
        ...base,
        unit: { tenantId: 'tenant-2', organizationId: 'school-a' },
      }).refusal,
    ).toBe('unit_not_in_leaf');
    expect(
      evaluateStructureDraft({
        ...base,
        unit: { tenantId: 'tenant-1', organizationId: 'school-b' },
      }).refusal,
    ).toBe('unit_not_in_leaf');
    expect(
      evaluateStructureDraft({ ...base, scopeIsOperationalLeaf: false })
        .refusal,
    ).toBe('group_root_scope');
    // A stale base or a concurrent supersession is an explicit conflict.
    expect(
      evaluateStructureDraft({
        ...base,
        baseVersionId: 'version-1',
        head: { id: 'version-2', versionNo: 2 },
      }).refusal,
    ).toBe('version_conflict');
    expect(
      evaluateStructureDraft({
        ...base,
        head: { id: 'version-1', versionNo: 1 },
      }).refusal,
    ).toBe('version_conflict');
    // A rename is a new linked draft that grants nothing and rewrites nothing.
    expect(
      evaluateStructureDraft({
        ...base,
        requestDigest: 'digest-rename',
        baseVersionId: 'version-1',
        head: { id: 'version-1', versionNo: 1 },
      }),
    ).toMatchObject({
      action: 'create',
      versionNo: 2,
      supersedesId: 'version-1',
      publicationState: 'draft',
      authorityEffect: 'none',
      rewritesPublishedReferences: false,
    });
    // Publication is a separate transition of the current head only.
    expect(
      evaluateStructurePublication(
        { id: 'version-2', publicationState: 'draft' },
        'version-2',
      ),
    ).toEqual({ allowed: true, refusal: null, alreadyPublished: false });
    expect(
      evaluateStructurePublication(
        { id: 'version-1', publicationState: 'draft' },
        'version-2',
      ).refusal,
    ).toBe('superseded_by_newer_version');
    expect(evaluateStructurePublication(null, 'version-2').refusal).toBe(
      'version_not_found',
    );
  });

  it('BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references', () => {
    const flat = {
      model: 'flat' as const,
      allowDepartmentNesting: false,
      ruleRef: 'rule-flat',
    };
    const parented = {
      model: 'parented' as const,
      allowDepartmentNesting: true,
      ruleRef: 'rule-parented',
    };
    const noFaculty = {
      requested: false,
      foundInLeaf: false,
      isCurrentPublished: false,
    };
    const currentFaculty = {
      requested: true,
      foundInLeaf: true,
      isCurrentPublished: true,
    };
    const noParent = {
      requested: false,
      foundInLeaf: false,
      stableId: null,
      isCurrentPublished: false,
      ancestorStableIds: [] as string[],
    };
    const parent = {
      ...noParent,
      requested: true,
      foundInLeaf: true,
      stableId: 'dept-0',
      isCurrentPublished: true,
    };
    const facts = (
      over: Partial<DepartmentStructureFacts>,
    ): DepartmentStructureFacts => ({
      rule: flat,
      departmentStableId: 'dept-1',
      faculty: noFaculty,
      parent: noParent,
      ...over,
    });
    // The flat model may omit a faculty; the parented model needs its exact one.
    expect(evaluateDepartmentStructure(facts({}))).toEqual({
      allowed: true,
      refusal: null,
      structureModel: 'flat',
      authorityEffect: 'none',
    });
    expect(evaluateDepartmentStructure(facts({ rule: parented })).refusal).toBe(
      'faculty_required',
    );
    expect(
      evaluateDepartmentStructure(
        facts({ rule: parented, faculty: currentFaculty }),
      ).allowed,
    ).toBe(true);
    expect(
      evaluateDepartmentStructure(
        facts({
          rule: parented,
          faculty: { ...currentFaculty, foundInLeaf: false },
        }),
      ).refusal,
    ).toBe('cross_school_parent');
    expect(
      evaluateDepartmentStructure(
        facts({
          rule: parented,
          faculty: { ...currentFaculty, isCurrentPublished: false },
        }),
      ).refusal,
    ).toBe('stale_parent');
    // Disallowed nesting, cycles, cross-school and stale parents refuse.
    expect(evaluateDepartmentStructure(facts({ parent })).refusal).toBe(
      'nesting_not_allowed',
    );
    const nested = { rule: parented, faculty: currentFaculty };
    expect(
      evaluateDepartmentStructure(facts({ ...nested, parent })).allowed,
    ).toBe(true);
    expect(
      evaluateDepartmentStructure(
        facts({ ...nested, parent: { ...parent, stableId: 'dept-1' } }),
      ).refusal,
    ).toBe('cycle');
    expect(
      evaluateDepartmentStructure(
        facts({
          ...nested,
          parent: { ...parent, ancestorStableIds: ['dept-9', 'dept-1'] },
        }),
      ).refusal,
    ).toBe('cycle');
    expect(
      evaluateDepartmentStructure(
        facts({ ...nested, parent: { ...parent, foundInLeaf: false } }),
      ).refusal,
    ).toBe('cross_school_parent');
    expect(
      evaluateDepartmentStructure(
        facts({ ...nested, parent: { ...parent, isCurrentPublished: false } }),
      ).refusal,
    ).toBe('stale_parent');
    expect(evaluateDepartmentStructure(facts({ rule: null })).refusal).toBe(
      'structure_rule_missing',
    );
    // A move or rename never repoints historical programme or appointment references.
    expect(
      evaluateReferenceRewrite(
        { kind: 'programme', pinnedVersionId: 'dv-1' },
        'dv-2',
      ),
    ).toEqual({ allowed: false, refusal: 'historical_reference_immutable' });
    expect(
      evaluateReferenceRewrite(
        { kind: 'appointment', pinnedVersionId: 'dv-1' },
        'dv-2',
      ).allowed,
    ).toBe(false);
    expect(
      evaluateReferenceRewrite(
        { kind: 'appointment', pinnedVersionId: 'dv-1' },
        'dv-1',
      ).allowed,
    ).toBe(true);
  });

  it('BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked', () => {
    const from = new Date('2026-02-01T00:00:00Z');
    const base: AppointmentFacts = {
      officeCode: 'DEAN',
      unitKind: 'faculty',
      interval: { from, to: null },
      unit: { published: true, isCurrentHead: true },
      staffInLeaf: true,
      assignment: {
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
        effectiveTo: null,
      },
      policy: { qualified: true, conflictFree: true },
      currentHolders: [],
      supersedesId: null,
    };
    expect(evaluateAppointment(base)).toEqual({
      allowed: true,
      refusal: null,
      chain: { stableId: null, versionNo: 1, supersedesId: null },
      authorityEffect: 'none',
    });
    // Concurrent replacement: one ordered version or an explicit conflict.
    const holder = { id: 'appointment-1', stableId: 'seat-1', versionNo: 1 };
    expect(
      evaluateAppointment({
        ...base,
        currentHolders: [holder],
        supersedesId: 'appointment-1',
      }).chain,
    ).toEqual({
      stableId: 'seat-1',
      versionNo: 2,
      supersedesId: 'appointment-1',
    });
    expect(
      evaluateAppointment({
        ...base,
        currentHolders: [
          { id: 'appointment-2', stableId: 'seat-1', versionNo: 2 },
        ],
        supersedesId: 'appointment-1',
      }).refusal,
    ).toBe('version_conflict');
    expect(
      evaluateAppointment({ ...base, currentHolders: [holder] }).refusal,
    ).toBe('office_conflict');
    // Wrong unit, expired assignment, missing qualification, conflicted authority.
    const refusalOf = (over: Partial<AppointmentFacts>) =>
      evaluateAppointment({ ...base, ...over }).refusal;
    expect(refusalOf({ unitKind: 'department' })).toBe('office_unit_mismatch');
    expect(refusalOf({ interval: { from, to: from } })).toBe(
      'interval_invalid',
    );
    expect(refusalOf({ unit: null })).toBe('unit_not_found');
    expect(refusalOf({ unit: { published: true, isCurrentHead: false } })).toBe(
      'unit_not_current',
    );
    expect(refusalOf({ staffInLeaf: false })).toBe('staff_not_in_leaf');
    expect(refusalOf({ assignment: null })).toBe('assignment_invalid');
    expect(
      refusalOf({
        assignment: {
          effectiveFrom: new Date('2026-01-01T00:00:00Z'),
          effectiveTo: new Date('2026-06-01T00:00:00Z'),
        },
      }),
    ).toBe('assignment_invalid');
    expect(refusalOf({ policy: null })).toBe('qualification_missing');
    expect(
      refusalOf({ policy: { qualified: false, conflictFree: true } }),
    ).toBe('qualification_missing');
    expect(
      refusalOf({ policy: { qualified: true, conflictFree: false } }),
    ).toBe('office_conflict');
    // Office-dependent actions need the current office AND a separate grant.
    const at = new Date('2026-06-01T00:00:00Z');
    const held = {
      appointment: {
        endedAt: null,
        effectiveFrom: from,
        effectiveTo: null,
        superseded: false,
      },
      assignmentCurrent: true,
      operationGranted: true,
      at,
    };
    expect(evaluateOfficeDependentAction(held)).toEqual({
      allowed: true,
      refusal: null,
    });
    expect(
      evaluateOfficeDependentAction({ ...held, operationGranted: false })
        .refusal,
    ).toBe('grant_missing');
    expect(
      evaluateOfficeDependentAction({
        ...held,
        appointment: {
          ...held.appointment,
          endedAt: new Date('2026-05-01T00:00:00Z'),
        },
      }).refusal,
    ).toBe('office_not_held');
    expect(
      evaluateOfficeDependentAction({
        ...held,
        appointment: { ...held.appointment, effectiveTo: at },
      }).refusal,
    ).toBe('office_not_held');
    expect(
      evaluateOfficeDependentAction({
        ...held,
        appointment: { ...held.appointment, superseded: true },
      }).refusal,
    ).toBe('office_not_held');
    expect(
      evaluateOfficeDependentAction({ ...held, assignmentCurrent: false })
        .refusal,
    ).toBe('office_not_held');
    expect(
      evaluateOfficeDependentAction({ ...held, appointment: null }).refusal,
    ).toBe('office_not_held');
  });

  it('BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001: Registration preparation never claims submission, eligibility or a licence', () => {
    const at = new Date('2026-06-01T00:00:00Z');
    const caseRow = {
      learnerId: 'learner-1',
      organizationId: 'school-a',
      regulatorRef: 'regulator-gh',
      jurisdictionCode: 'GH',
      routeRef: 'route-1',
      checklistVersionRef: 'checklist-v1',
      state: 'open',
    };
    const request = {
      learnerId: 'learner-1',
      organizationId: 'school-a',
      regulatorRef: 'regulator-gh',
      jurisdictionCode: 'GH',
      routeRef: 'route-1',
    };
    const verified = (
      itemKey: string,
      extra: Partial<{
        learnerId: string;
        source: string;
        state: 'verified' | 'disputed';
        expiresAt: Date | null;
      }> = {},
    ) => ({
      itemKey,
      requiresVerified: true,
      evidence: {
        learnerId: 'learner-1',
        source: 'institution_record',
        state: 'verified' as const,
        expiresAt: null,
        ...extra,
      },
    });
    const facts: RegistrationReadinessFacts = {
      enabled: true,
      preparer: { kind: 'learner', delegationCurrent: false },
      caseRow,
      request,
      currentChecklistVersionRef: 'checklist-v1',
      evidenceChangedBeforeCommit: false,
      items: [verified('degree'), verified('placement')],
      at,
    };
    expect(evaluateRegistrationReadiness(facts)).toMatchObject({
      allowed: true,
      refusal: null,
      label: PREPARATION_ONLY_LABEL,
      preparationReady: true,
      checklistVersionRef: 'checklist-v1',
      submittedToRegulator: false,
      eligibilityEstablished: false,
      registrationEstablished: false,
      licenceVerified: false,
    });
    // Missing, expired and disputed items stay explicit and unsatisfied.
    const mixed = evaluateRegistrationReadiness({
      ...facts,
      items: [
        { itemKey: 'degree', requiresVerified: true, evidence: null },
        verified('placement', { expiresAt: new Date('2026-05-01T00:00:00Z') }),
        verified('conduct', { state: 'disputed' }),
      ],
    });
    expect(mixed.items).toEqual([
      { itemKey: 'degree', state: 'missing', satisfied: false },
      { itemKey: 'placement', state: 'expired', satisfied: false },
      { itemKey: 'conduct', state: 'disputed', satisfied: false },
    ]);
    expect(mixed.preparationReady).toBe(false);
    // An uploaded certificate or elapsed dates cannot satisfy a verified item.
    const uploaded = evaluateRegistrationReadiness({
      ...facts,
      items: [
        verified('degree', { source: 'uploaded_certificate' }),
        verified('placement', { source: 'elapsed_dates' }),
      ],
    });
    expect(uploaded.items.map((i) => i.state)).toEqual([
      'unverified',
      'unverified',
    ]);
    expect(uploaded.preparationReady).toBe(false);
    // Every substitution refuses and nothing ever claims registration.
    const cases: Array<[Partial<RegistrationReadinessFacts>, string]> = [
      [
        { items: [verified('degree', { learnerId: 'learner-2' })] },
        'foreign_learner_evidence',
      ],
      [
        { request: { ...request, regulatorRef: 'regulator-ke' } },
        'regulator_route_mismatch',
      ],
      [
        { request: { ...request, jurisdictionCode: 'KE' } },
        'regulator_route_mismatch',
      ],
      [
        { request: { ...request, routeRef: 'route-2' } },
        'regulator_route_mismatch',
      ],
      [{ currentChecklistVersionRef: 'checklist-v2' }, 'checklist_stale'],
      [{ currentChecklistVersionRef: null }, 'checklist_missing'],
      [
        { request: { ...request, learnerId: 'learner-2' } },
        'learner_or_school_substituted',
      ],
      [
        { request: { ...request, organizationId: 'school-b' } },
        'learner_or_school_substituted',
      ],
      [
        { preparer: { kind: 'delegated_advisor', delegationCurrent: false } },
        'preparer_not_current',
      ],
      [{ preparer: null }, 'preparer_not_current'],
      [{ evidenceChangedBeforeCommit: true }, 'evidence_changed_before_commit'],
      [{ caseRow: { ...caseRow, state: 'stale' } }, 'case_stale'],
      [{ enabled: false }, 'operation_disabled'],
    ];
    for (const [over, refusal] of cases) {
      expect(
        evaluateRegistrationReadiness({ ...facts, ...over }),
      ).toMatchObject({
        allowed: false,
        refusal,
        preparationReady: false,
        submittedToRegulator: false,
        licenceVerified: false,
      });
    }
  });
});
