import {
  activationBlockers,
  authoritativeRemainingMs,
  containsProtectedQuizData,
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  LMS_OFFLINE_REGISTER_ROWS,
  leaseState,
  OFFLINE_QUIZ_PROOF_KINDS,
  offlineQuizVerdict,
  partitionBytesRefusal,
  preloadDeclarationRefusal,
  preloadScopeRefusal,
  reconcileAnswerTiming,
  registerCells,
  renewedLeaseExpiry,
  type LmsOfflineProfile,
  type PreloadDeclaration,
  type PreloadScopeFacts,
} from './graph-lms-offline-experience-policy-helper';
import {
  accessibilityFailures,
  boundaryMatrixGaps,
  evaluateCapabilityClaim,
  evaluateJourneyMeasurement,
  LMS_ACCESSIBILITY_CHECKS,
  LMS_BOUNDARY_CASES,
  type CheckResult,
  type LmsAccessibilityCheck,
  type MeasurementEvidenceFacts,
} from './graph-lms-offline-evidence-policy-helper';
import {
  essentialContentReachable,
  printRefusal,
  selectMediaRepresentation,
  transferVerdict,
  type MediaRepresentationFacts,
} from './graph-lms-offline-media-policy-helper';
import {
  channelRefusal,
  SMS_ASSIGNMENT_NOTICE_PAYLOAD,
  smsPayloadLeaks,
} from './graph-lms-offline-channel-policy-helper';

const NOW = new Date('2027-02-01T08:00:00.000Z');
const HOUR = 3600 * 1000;

const testProfile = (
  over: Partial<LmsOfflineProfile> = {},
): LmsOfflineProfile => ({
  ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  id: 'TEST_PROFILE',
  cacheableDataClasses: ['course_material'],
  partitionByteBound: 10_000,
  maxLeaseSeconds: 24 * 3600,
  cohort: {
    deviceModel: 'named-low-end-phone',
    maxDeviceRamMb: 3072,
    networkProfile: 'slow-4g',
    maxDownlinkKbps: 1600,
    minRttMs: 150,
  },
  ...over,
});

const complete: Required<PreloadDeclaration> = {
  byteBound: 1_000,
  itemBound: 1,
  expiresAt: new Date(NOW.getTime() + HOUR),
  custodyKeyRef: 'custody/key-1',
  dataClass: 'course_material',
  integrityHash: 'a'.repeat(64),
  revocationRuleRef: 'revoke/rule-1',
  recoveryRuleRef: 'recover/rule-1',
};

const facts = (over: Partial<PreloadScopeFacts> = {}): PreloadScopeFacts => ({
  principalMatches: true,
  tenantMatches: true,
  schoolMatches: true,
  resourceFound: true,
  resourceVersionCurrent: true,
  projectionBytes: 800,
  projectionItems: 1,
  activePartitionBytes: 0,
  now: NOW,
  ...over,
});

const evidence = (
  over: Partial<MeasurementEvidenceFacts> = {},
): MeasurementEvidenceFacts => ({
  journey: 'lms.quiz',
  artifactHash: 'artifact-1',
  deviceModel: 'named-low-end-phone',
  deviceRamMb: 3072,
  networkProfile: 'slow-4g',
  downlinkKbps: 1600,
  rttMs: 150,
  bytes: 100,
  latencyMs: 100,
  memoryMb: 100,
  batteryPct: 1,
  accessibilityMode: true,
  thresholdsVersion: 'v1',
  ...over,
});

const thresholds = {
  version: 'v1',
  maxBytes: 1000,
  maxLatencyMs: 1000,
  maxMemoryMb: 1000,
  maxBatteryPct: 5,
  degradationRef: 'lms.quiz.degraded_online_only',
};

const rep = (
  over: Partial<MediaRepresentationFacts>,
): MediaRepresentationFacts => ({
  id: 'rep',
  codec: 'h264',
  container: 'mp4',
  measuredCompatible: true,
  decodeCostOk: true,
  byteSize: 1000,
  licenceDownloadAllowed: false,
  privacyDownloadAllowed: false,
  downloadExpiresAt: null,
  storageAuthorityRef: null,
  ...over,
});

describe('graph-lms-offline-experience policy helper', () => {
  it('BP-BLUEPRINT-0672-AC-001: Preload content without a declared byte bound, expiry or custody key', () => {
    // FR-001 / US-69.1: one refusal per missing input, before any domain read.
    expect(preloadDeclarationRefusal({ ...complete, byteBound: null })).toBe(
      'bound_missing',
    );
    expect(preloadDeclarationRefusal({ ...complete, itemBound: 0 })).toBe(
      'bound_missing',
    );
    expect(preloadDeclarationRefusal({ ...complete, expiresAt: null })).toBe(
      'expiry_missing',
    );
    expect(preloadDeclarationRefusal({ ...complete, custodyKeyRef: '' })).toBe(
      'custody_key_missing',
    );
    expect(preloadDeclarationRefusal({ ...complete, dataClass: null })).toBe(
      'data_class_unclassified',
    );
    expect(
      preloadDeclarationRefusal({ ...complete, integrityHash: null }),
    ).toBe('integrity_missing');
    expect(
      preloadDeclarationRefusal({ ...complete, revocationRuleRef: ' ' }),
    ).toBe('revocation_rule_missing');
    expect(
      preloadDeclarationRefusal({ ...complete, recoveryRuleRef: null }),
    ).toBe('recovery_rule_missing');
    expect(preloadDeclarationRefusal(complete)).toBeNull();

    const profile = testProfile();
    // Wrong principal, tenant, school or resource refuse the same way.
    for (const key of [
      'principalMatches',
      'tenantMatches',
      'schoolMatches',
      'resourceFound',
    ] as const) {
      expect(
        preloadScopeRefusal(complete, facts({ [key]: false }), profile),
      ).toBe('scope_mismatch');
    }
    expect(
      preloadScopeRefusal(
        { ...complete, dataClass: 'answer_key' },
        facts(),
        profile,
      ),
    ).toBe('data_class_protected');
    expect(
      preloadScopeRefusal(
        { ...complete, dataClass: 'forum_thread' },
        facts(),
        profile,
      ),
    ).toBe('data_class_unclassified');
    expect(
      preloadScopeRefusal(complete, facts({ projectionBytes: 1001 }), profile),
    ).toBe('projection_exceeds_bound');
    expect(
      preloadScopeRefusal(complete, facts({ projectionBytes: null }), profile),
    ).toBe('projection_exceeds_bound');
    // Only the exact bounded permitted projection passes.
    expect(preloadScopeRefusal(complete, facts(), profile)).toBeNull();
    // Release 1 stores nothing: no cacheable class, no lease policy.
    expect(
      preloadScopeRefusal(
        complete,
        facts(),
        FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
      ),
    ).not.toBeNull();
  });

  it('BP-BLUEPRINT-0675-AC-001: Attempt an offline quiz download before leakage and timing proofs exist', () => {
    // FR-002 / US-69.2.
    const none = offlineQuizVerdict(FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE, []);
    expect(none).toEqual({
      available: false,
      missing: [...OFFLINE_QUIZ_PROOF_KINDS],
      recovery: 'continue_online_when_connected',
    });
    // A receipt never enables a kind the profile does not list.
    expect(
      offlineQuizVerdict(testProfile(), [...OFFLINE_QUIZ_PROOF_KINDS])
        .available,
    ).toBe(false);
    const listed = testProfile({
      offlineQuizProofKinds: [...OFFLINE_QUIZ_PROOF_KINDS],
    });
    expect(offlineQuizVerdict(listed, ['anti_replay']).available).toBe(false);
    expect(offlineQuizVerdict(listed, [...OFFLINE_QUIZ_PROOF_KINDS])).toEqual({
      available: true,
    });
    // With proofs the package is key-free: any answer-key field is contained.
    expect(
      containsProtectedQuizData({
        items: [{ prompt: 'q', correct_answer: 'a' }],
      }),
    ).toBe(true);
    expect(
      containsProtectedQuizData(
        { items: [{ prompt: 'CANARY-123' }] },
        'CANARY-123',
      ),
    ).toBe(true);
    expect(
      containsProtectedQuizData(
        { items: [{ prompt: 'q', options: ['a', 'b'] }] },
        'CANARY-123',
      ),
    ).toBe(false);
    // The authoritative deadline keeps running; late work is preserved.
    const deadline = new Date(NOW.getTime() + 60_000);
    expect(
      authoritativeRemainingMs(deadline, new Date(NOW.getTime() + 90_000)),
    ).toBe(0);
    expect(
      reconcileAnswerTiming(deadline, new Date(NOW.getTime() + 90_000)),
    ).toBe('after_deadline_preserved');
    expect(reconcileAnswerTiming(deadline, NOW)).toBe('within_deadline');
  });

  it('BP-BLUEPRINT-0676-AC-001: Benchmark only a high-end phone on fast Wi-Fi', () => {
    // FR-003 / US-69.3.
    const base = {
      journey: 'lms.quiz',
      artifactHash: 'artifact-1',
      cohort: testProfile().cohort,
      thresholds,
    };
    const highEnd = evaluateJourneyMeasurement({
      ...base,
      evidence: [
        evidence({
          deviceModel: 'flagship',
          deviceRamMb: 12288,
          networkProfile: 'wifi',
          downlinkKbps: 100000,
          rttMs: 5,
        }),
      ],
    });
    expect(highEnd).toMatchObject({
      verified: false,
      failures: ['cohort_mismatch'],
    });
    expect(
      evaluateJourneyMeasurement({
        ...base,
        thresholds: null,
        evidence: [evidence()],
      }),
    ).toMatchObject({
      verified: false,
      failures: ['thresholds_missing'],
    });
    const breach = evaluateJourneyMeasurement({
      ...base,
      evidence: [evidence({ latencyMs: 5000 })],
    });
    expect(breach).toMatchObject({
      verified: false,
      failures: ['budget_breach'],
      degradationRef: 'lms.quiz.degraded_online_only',
      breachSignal: true,
    });
    expect(
      evaluateJourneyMeasurement({
        ...base,
        evidence: [evidence({ batteryPct: null })],
      }),
    ).toMatchObject({
      failures: ['metric_missing'],
    });
    expect(
      evaluateJourneyMeasurement({
        ...base,
        evidence: [evidence({ accessibilityMode: false })],
      }),
    ).toMatchObject({
      failures: ['accessibility_mode_missing'],
    });
    expect(
      evaluateJourneyMeasurement({
        ...base,
        evidence: [evidence({ artifactHash: 'other' })],
      }),
    ).toMatchObject({
      failures: ['wrong_artifact'],
    });
    expect(
      evaluateJourneyMeasurement({ ...base, evidence: [evidence()] }),
    ).toEqual({ verified: true });
  });

  it('BP-BLUEPRINT-0677-AC-001: Require HEVC decoding or mandatory streaming on an unsupported device', () => {
    // FR-004 / US-69.4.
    const reps = [
      rep({ id: 'hevc', codec: 'hevc', byteSize: 500 }),
      rep({ id: 'h264', codec: 'h264', byteSize: 900 }),
    ];
    const chosen = selectMediaRepresentation(
      reps,
      { decoders: ['h264'] },
      'transcript/1',
      NOW,
    );
    expect(chosen).toEqual({
      chosenId: 'h264',
      downloadOffered: false,
      textAlternativeRef: 'transcript/1',
    });
    const withAuthority = selectMediaRepresentation(
      [
        rep({
          id: 'h264',
          licenceDownloadAllowed: true,
          privacyDownloadAllowed: true,
          downloadExpiresAt: new Date(NOW.getTime() + HOUR),
          storageAuthorityRef: 'storage/1',
        }),
      ],
      { decoders: ['h264'] },
      'transcript/1',
      NOW,
    );
    expect(withAuthority.downloadOffered).toBe(true);
    const noDecoder = selectMediaRepresentation(
      reps,
      { decoders: [] },
      'transcript/1',
      NOW,
    );
    expect(noDecoder).toEqual({
      chosenId: null,
      downloadOffered: false,
      textAlternativeRef: 'transcript/1',
    });
    const unmeasured = selectMediaRepresentation(
      [rep({ measuredCompatible: false })],
      { decoders: ['h264'] },
      null,
      NOW,
    );
    expect(unmeasured.chosenId).toBeNull();
  });

  it('BP-BLUEPRINT-0678-AC-001: Exceed the measured single-request transfer limit while resumability is unapproved', () => {
    // FR-005 / US-69.4.
    const limit = { limitBytes: 1000, resumableApproved: false };
    const base = {
      limit,
      storagePolicyBytes: 1000,
      singleRequestEnvelopeBytes: 1000,
      warningAcknowledged: true,
    };
    expect(transferVerdict({ ...base, sizeBytes: 1001 })).toEqual({
      status: 'refused',
      reason: 'limit_exceeded',
    });
    expect(
      transferVerdict({
        ...base,
        sizeBytes: 900,
        singleRequestEnvelopeBytes: 500,
      }),
    ).toEqual({
      status: 'refused',
      reason: 'beyond_single_request_envelope',
    });
    expect(
      transferVerdict({ ...base, sizeBytes: 900, warningAcknowledged: false }),
    ).toMatchObject({
      status: 'warning_required',
    });
    expect(transferVerdict({ ...base, sizeBytes: 900 })).toMatchObject({
      status: 'reservable',
      resumable: false,
    });
    expect(
      transferVerdict({ ...base, sizeBytes: 900, storagePolicyBytes: 2000 }),
    ).toEqual({
      status: 'refused',
      reason: 'storage_policy_mismatch',
    });
    expect(transferVerdict({ ...base, sizeBytes: 900, limit: null })).toEqual({
      status: 'refused',
      reason: 'category_undeclared',
    });
  });

  it('BP-BLUEPRINT-0679-AC-001: Complete a quiz or forum with screen reader, keyboard or switch and large text', () => {
    // FR-006 / US-69.3.
    const allPass = Object.fromEntries(
      LMS_ACCESSIBILITY_CHECKS.map((c) => [c, 'pass']),
    ) as Record<LmsAccessibilityCheck, CheckResult>;
    const base = {
      hasMedia: true,
      hasAssessment: true,
      minTouchTargetPx: 48,
      touchTargetExceptionRef: null,
    };
    expect(accessibilityFailures({ ...base, results: allPass })).toEqual([]);
    expect(
      accessibilityFailures({
        ...base,
        results: { ...allPass, timing_controls_reachable: 'fail' },
      }),
    ).toEqual(['timing_controls_reachable']);
    const { recovery_controls_reachable: _omit, ...missing } = allPass;
    expect(accessibilityFailures({ ...base, results: missing })).toEqual([
      'recovery_controls_reachable',
    ]);
    expect(
      accessibilityFailures({
        ...base,
        results: allPass,
        minTouchTargetPx: 30,
      }),
    ).toEqual(['touch_targets']);
    expect(
      accessibilityFailures({
        ...base,
        results: allPass,
        minTouchTargetPx: 30,
        touchTargetExceptionRef: 'exc/1',
      }),
    ).toEqual([]);
    // A forum without media may mark captions not applicable; a quiz may not skip its alternative.
    expect(
      accessibilityFailures({
        ...base,
        hasMedia: false,
        hasAssessment: false,
        results: {
          ...allPass,
          captions_or_transcripts: 'not_applicable',
          accessible_assessment_alternative: 'not_applicable',
        },
      }),
    ).toEqual([]);
    expect(
      accessibilityFailures({
        ...base,
        results: {
          ...allPass,
          accessible_assessment_alternative: 'not_applicable',
        },
      }),
    ).toEqual(['accessible_assessment_alternative']);
  });

  it('BP-BLUEPRINT-0680-AC-001: Enable SMS assignment notices and request USSD grades', () => {
    // FR-007 / US-69.5.
    const profile = testProfile({
      channelProviders: {
        sms_assignment_notice: 'sandbox-sms',
        ussd_grades: null,
      },
    });
    const smsGrant = {
      channel: 'sms_assignment_notice' as const,
      identityBindingRef: 'id/1',
      disclosureClass: null,
      providerRef: 'sandbox-sms',
      consentRef: 'consent/1',
      revoked: false,
    };
    expect(
      channelRefusal('sms_assignment_notice', profile, smsGrant),
    ).toBeNull();
    expect(channelRefusal('ussd_grades', profile, smsGrant)).toBe(
      'provider_not_in_profile',
    );
    const ussdProfile = testProfile({
      channelProviders: {
        sms_assignment_notice: 'sandbox-sms',
        ussd_grades: 'sandbox-ussd',
      },
    });
    expect(channelRefusal('ussd_grades', ussdProfile, smsGrant)).toBe(
      'grant_missing',
    );
    expect(
      channelRefusal('sms_assignment_notice', profile, {
        ...smsGrant,
        consentRef: null,
      }),
    ).toBe('consent_missing');
    expect(smsPayloadLeaks(SMS_ASSIGNMENT_NOTICE_PAYLOAD)).toBe(false);
    expect(
      smsPayloadLeaks({
        ...SMS_ASSIGNMENT_NOTICE_PAYLOAD,
        variables: { score: '90' },
      }),
    ).toBe(true);
    expect(
      channelRefusal(
        'sms_assignment_notice',
        FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
        smsGrant,
      ),
    ).toBe('provider_not_in_profile');
    expect(
      channelRefusal('ussd_grades', FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE, null),
    ).toBe('provider_not_in_profile');
  });

  it('BP-BLUEPRINT-0681-AC-001: Require video to access essential content or print private data without policy', () => {
    // FR-008 / US-69.4.
    expect(
      essentialContentReachable({
        isVideo: true,
        textAlternativeRef: 'text/1',
      }),
    ).toBe(true);
    expect(
      essentialContentReachable({ isVideo: true, textAlternativeRef: null }),
    ).toBe(false);
    const base = {
      printPolicyRef: 'print/1',
      printAuthorized: true,
      includesPrivateData: false,
      policyCoversPrivateData: false,
      accessibleOutputAvailable: true,
    };
    expect(printRefusal({ ...base, printPolicyRef: null })).toBe(
      'print_policy_missing',
    );
    expect(printRefusal({ ...base, printAuthorized: false })).toBe(
      'print_not_authorized',
    );
    expect(printRefusal({ ...base, includesPrivateData: true })).toBe(
      'private_data_not_covered',
    );
    expect(printRefusal({ ...base, accessibleOutputAvailable: false })).toBe(
      'accessible_output_unavailable',
    );
    expect(printRefusal(base)).toBeNull();
  });

  it('BP-BLUEPRINT-0682-AC-001: Render every LMS screen with synthetic data', () => {
    // FR-009 / US-69.6.
    const claim = evaluateCapabilityClaim({
      operation: 'lms.offline.preload.authorize',
      approvedInScope: true,
      admittedByProfile: true,
      evidence: [
        {
          kind: 'synthetic_render',
          operation: 'lms.offline.preload.authorize',
          retained: true,
        },
        {
          kind: 'page_render',
          operation: 'lms.offline.preload.authorize',
          retained: true,
        },
      ],
      registerBlockers: [],
    });
    expect(claim).toMatchObject({
      verified: false,
      enabled: false,
      productionReady: false,
    });
    expect(claim.blockers).toContain('conformance_evidence_missing');
    const proved = evaluateCapabilityClaim({
      operation: 'lms.offline.preload.authorize',
      approvedInScope: true,
      admittedByProfile: true,
      evidence: [
        {
          kind: 'conformance_test',
          operation: 'lms.offline.preload.authorize',
          retained: true,
        },
      ],
      registerBlockers: activationBlockers(registerCells()),
    });
    expect(proved.verified).toBe(true);
    expect(proved.enabled).toBe(false);
    expect(proved.productionReady).toBe(false);
  });

  it('BP-BLUEPRINT-0683-AC-001: Scope, payload and object denials refuse before publication or disclosure', () => {
    // FR-010 / US-69.6.
    expect(boundaryMatrixGaps(LMS_BOUNDARY_CASES)).toEqual([]);
    for (const id of [
      'wrong_scope',
      'conflicting_anchor',
      'absent_payload',
      'competing_payload',
      'wrong_type_payload',
      'unaccepted_object',
      'infected_object',
    ]) {
      const found = LMS_BOUNDARY_CASES.find((b) => b.id === id);
      expect(found?.result).toMatch(/^deny_/);
      expect(found?.signal).not.toMatch(/[0-9a-f]{8}-/);
    }
    expect(
      boundaryMatrixGaps(
        LMS_BOUNDARY_CASES.filter((b) => b.category !== 'key'),
      ),
    ).toEqual(['key']);
  });
});

describe('BPB-LMS-OFFLINE-EXPERIENCE row behaviour (D2)', () => {
  it('FR-011: every owned row carries 001..012 PENDING and 013 APPLIES, and PENDING blocks activation', () => {
    expect(LMS_OFFLINE_REGISTER_ROWS).toHaveLength(10);
    const cells = registerCells();
    expect(cells.BP_GLOBAL_AC_013).toBe('APPLIES');
    expect(activationBlockers(cells)).toHaveLength(12);
    expect(
      activationBlockers({ ...cells, BP_GLOBAL_AC_001: 'N/A:' }),
    ).toContain('BP_GLOBAL_AC_001');
    expect(
      activationBlockers({ ...cells, BP_GLOBAL_AC_001: 'N/A:receipt-1' }),
    ).not.toContain('BP_GLOBAL_AC_001');
  });

  it('FR-012: the authorized byte sum per principal and device never exceeds the partition bound', () => {
    expect(partitionBytesRefusal(9_500, 400, 10_000)).toBeNull();
    expect(partitionBytesRefusal(9_500, 600, 10_000)).toBe(
      'partition_bound_exceeded',
    );
    expect(partitionBytesRefusal(0, 1, null)).toBe('partition_bound_exceeded');
    expect(
      preloadScopeRefusal(
        complete,
        facts({ activePartitionBytes: 9_500 }),
        testProfile(),
      ),
    ).toBe('partition_bound_exceeded');
  });

  it('FR-001: lease state follows server time and a renewal never runs past the profile maximum', () => {
    const lease = {
      expiresAt: new Date(NOW.getTime() + HOUR),
      revokedAt: null,
      supersededAt: null,
    };
    expect(leaseState(lease, NOW)).toBe('active');
    expect(leaseState(lease, new Date(NOW.getTime() + 2 * HOUR))).toBe(
      'expired',
    );
    expect(leaseState({ ...lease, revokedAt: NOW }, NOW)).toBe('revoked');
    expect(
      renewedLeaseExpiry(NOW, FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE),
    ).toBeNull();
    expect(renewedLeaseExpiry(NOW, testProfile())?.getTime()).toBe(
      NOW.getTime() + 24 * HOUR,
    );
    expect(
      preloadScopeRefusal(
        { ...complete, expiresAt: new Date(NOW.getTime() + 48 * HOUR) },
        facts(),
        testProfile(),
      ),
    ).toBe('expiry_out_of_policy');
  });
});
