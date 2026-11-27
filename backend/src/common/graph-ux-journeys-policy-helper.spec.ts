import {
  GLOBAL_CRITERIA,
  MATRIX_SCENARIO_CLASSES,
  OUTCOME_SAFE_ACTION,
  PENDING_TEXT,
  SIDE_STATES,
  UX_OUTCOME_CODES,
  ambiguousSideStatePairs,
  allowsRepeatMutation,
  appendCorrection,
  decideAtBoundary,
  decideHandoffCreate,
  decideReconcile,
  evaluateJourneyPackage,
  evaluateParticipation,
  evaluateProfileMatrix,
  evaluateTokenChange,
  implicitEnrolments,
  outcomeForCode,
  planRestore,
  presentsAsSaved,
  projectNavigation,
  redactContactRow,
  resolveAudience,
  signalProves,
  survivesReload,
  undoAllowed,
  unadmittedExposures,
  unreconciledAgeSeconds,
  viewStateForList,
  type AdmissionInput,
  type CorrectionVersion,
  type JourneyPackage,
  type ProfileCriterionMatrix,
  type TokenChange,
} from './graph-ux-journeys-policy-helper';

const NOW = Date.UTC(2026, 10, 10, 12, 0, 0);

function completePackage(): JourneyPackage {
  const ev = (id: string) => ({ id, kind: 'designed_wireframe' as const });
  return {
    journeyId: 'daily-attendance',
    authorId: 'ux-1',
    actorContext: {
      actor: 'class_teacher',
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      evidenceIds: ['research-7'],
    },
    wireflowRef: 'wireflow-attendance-v3',
    wireframes: [
      { stateId: 'current', family: 'normal', evidence: ev('wf-1') },
      { stateId: 'degraded', family: 'adverse', evidence: ev('wf-2') },
      { stateId: 'error', family: 'adverse', evidence: ev('wf-3') },
      { stateId: 'stale_offline', family: 'offline', evidence: ev('wf-4') },
      { stateId: 'indeterminate', family: 'provider', evidence: ev('wf-5') },
      { stateId: 'reconciling', family: 'recovery', evidence: ev('wf-6') },
    ],
    criteria: [
      { id: 's1', kind: 'success', metric: 'task_time_p95', target: '<=90s' },
      { id: 'r1', kind: 'recovery', metric: 'recovered_share', target: '100%' },
    ],
    accessibilityReviewRef: 'a11y-review-1',
    localisationReviewRef: 'l10n-review-1',
    productionSupportEvidenceRef: 'support-evidence-1',
    applicableOwnerRoles: ['privacy'],
    approvals: [
      { role: 'product_owner', approverId: 'owner-1' },
      { role: 'privacy', approverId: 'privacy-1' },
    ],
  };
}

function completeMatrix(): ProfileCriterionMatrix {
  const journeyCriteria = ['UX-JOURNEY-AC-001'];
  return {
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    journeyCriteria,
    cells: [...GLOBAL_CRITERIA, ...journeyCriteria].map((criterionId) => ({
      criterionId,
      applicability: 'EVIDENCED' as const,
      evidenceRef: `ev-${criterionId}`,
      evidenceDigest: 'd1',
      dependentClaims: [`claim-${criterionId}`],
    })),
    scenarios: MATRIX_SCENARIO_CLASSES.map((scenario) => ({
      scenario,
      evidenceRef: `ev-${scenario}`,
    })),
  };
}

function admission(overrides: Partial<AdmissionInput> = {}): AdmissionInput {
  return {
    releaseState: 'ADMITTED',
    surface: 'portal',
    published: [
      { operationId: 'SETUP_SCHOOL', surfaces: ['portal'] },
      { operationId: 'MARK_ATTENDANCE', surfaces: ['native'] },
      { operationId: 'HR_PAYROLL', surfaces: ['portal'], module: 'hr' },
      { operationId: 'LMS_COURSE', surfaces: ['portal'], module: 'lms' },
      { operationId: 'CLINIC_VISIT', surfaces: ['portal'], module: 'health' },
    ],
    grantedOperations: new Set([
      'SETUP_SCHOOL',
      'MARK_ATTENDANCE',
      'HR_PAYROLL',
      'LMS_COURSE',
      'CLINIC_VISIT',
    ]),
    ...overrides,
  };
}

function tokenChange(overrides: Partial<TokenChange> = {}): TokenChange {
  return {
    tokens: [
      {
        name: 'color.text.primary',
        category: 'color',
        values: { light: '#111111', dark: '#f5f5f5', high_contrast: '#000000' },
      },
      {
        name: 'color.surface',
        category: 'color',
        values: { light: '#ffffff', dark: '#121212', high_contrast: '#ffffff' },
      },
      {
        name: 'color.focus',
        category: 'color',
        values: { light: '#0b57d0', dark: '#a8c7fa', high_contrast: '#000000' },
      },
      { name: 'spacing.md', category: 'spacing', values: { light: '16px' } },
    ],
    contrastPairs: [
      {
        id: 'body-text',
        kind: 'text',
        foreground: 'color.text.primary',
        background: 'color.surface',
      },
      {
        id: 'focus-ring',
        kind: 'focus',
        foreground: 'color.focus',
        background: 'color.surface',
      },
    ],
    addedDependencies: [],
    webStorageKeys: ['bp.theme.mode'],
    nativeStorageKeys: ['bp_native_theme_mode'],
    artifacts: ['{"color.surface":"#ffffff"}'],
    ...overrides,
  };
}

describe('graph-ux-journeys policy', () => {
  it('BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation', () => {
    const complete = evaluateJourneyPackage(completePackage());
    expect(complete).toEqual({
      authorizesUi: true,
      missing: [],
      dependentUiTask: 'unblocked',
    });

    const noOffline = completePackage();
    noOffline.wireframes = noOffline.wireframes!.filter(
      (w) => w.family !== 'offline',
    );
    noOffline.actorContext = undefined;
    noOffline.criteria = [{ id: 's1', kind: 'success' }];
    const refused = evaluateJourneyPackage(noOffline);
    expect(refused.authorizesUi).toBe(false);
    expect(refused.dependentUiTask).toBe('blocked');
    expect(refused.missing).toEqual(
      expect.arrayContaining([
        'actor_context.actor',
        'actor_context.profile',
        'actor_context.evidence',
        'state_family.offline',
        'criterion.success',
        'criterion.recovery',
      ]),
    );

    // A generated wireframe alone is rejected as evidence (FR-002).
    const generated = completePackage();
    generated.wireframes = generated.wireframes!.map((w) => ({
      ...w,
      evidence: { id: w.evidence.id, kind: 'generated_wireframe' as const },
    }));
    expect(evaluateJourneyPackage(generated).missing).toContain('wireframes');

    // UX and engineering cannot self-approve product authority.
    const selfApproved = completePackage();
    selfApproved.approvals = [
      { role: 'ux', approverId: 'ux-2' },
      { role: 'product_owner', approverId: 'ux-1' },
    ];
    expect(evaluateJourneyPackage(selfApproved).missing).toEqual(
      expect.arrayContaining(['approval.product_owner', 'approval.privacy']),
    );
  });

  it('BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance', () => {
    expect(evaluateProfileMatrix(completeMatrix())).toMatchObject({
      accepted: true,
      failures: [],
      invalidatedClaims: [],
    });

    const removed = completeMatrix();
    removed.cells = removed.cells.filter(
      (c) => c.criterionId !== 'BP-GLOBAL-AC-007',
    );
    expect(evaluateProfileMatrix(removed).failures).toEqual([
      { kind: 'missing_cell', ref: 'BP-GLOBAL-AC-007' },
    ]);

    const blanket = completeMatrix();
    blanket.cells[2] = {
      criterionId: blanket.cells[2].criterionId,
      applicability: 'N/A',
      reason: 'N/A',
      dependentClaims: ['claim-only-this'],
    };
    const verdict = evaluateProfileMatrix(blanket);
    expect(verdict.accepted).toBe(false);
    expect(verdict.failures).toEqual([
      { kind: 'blanket_na', ref: 'BP-GLOBAL-AC-003' },
    ]);
    expect(verdict.invalidatedClaims).toEqual(['claim-only-this']);
    expect(verdict.scheduledProofs).toEqual([
      'FIRST_SCHOOL_PORTAL_V1:BP-GLOBAL-AC-003',
    ]);

    const justified = completeMatrix();
    justified.cells[2] = {
      criterionId: justified.cells[2].criterionId,
      applicability: 'N/A',
      reason: 'No payment provider is enabled in this profile',
      evidenceRef: 'decision-receipt-12',
      approver: 'owner-1',
    };
    expect(evaluateProfileMatrix(justified).accepted).toBe(true);

    const noScenario = completeMatrix();
    noScenario.scenarios = noScenario.scenarios.filter(
      (s) => s.scenario !== 'device.low_end_representative',
    );
    expect(evaluateProfileMatrix(noScenario).failures).toEqual([
      {
        kind: 'missing_scenario_evidence',
        ref: 'device.low_end_representative',
      },
    ]);

    const stale = completeMatrix();
    stale.currentDigests = { 'BP-GLOBAL-AC-001': 'd2' };
    expect(evaluateProfileMatrix(stale).failures).toEqual([
      { kind: 'stale_cell', ref: 'BP-GLOBAL-AC-001' },
    ]);
  });

  it('BP-UX-STATE-MODEL-AC-001 Load failure is not empty and pending is not committed', () => {
    expect(viewStateForList({ ok: false })).toBe('error');
    expect(viewStateForList({ ok: true, itemCount: 0 })).toBe('error');
    expect(
      viewStateForList({
        ok: true,
        itemCount: 0,
        completeness: { complete: false },
      }),
    ).toBe('error');
    expect(
      viewStateForList({
        ok: true,
        itemCount: 0,
        completeness: { complete: true },
      }),
    ).toBe('empty');
    expect(presentsAsSaved('pending_intent')).toBe(false);
    expect(presentsAsSaved('local_draft')).toBe(false);
    expect(presentsAsSaved('committed')).toBe(true);
    expect(PENDING_TEXT).toBe('Waiting to sync, on this device only');
    expect(survivesReload('conflicted')).toBe(true);
    expect(survivesReload('indeterminate')).toBe(true);
  });

  it('BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions', () => {
    const outcomes = [
      UX_OUTCOME_CODES.AUTH_REQUIRED,
      UX_OUTCOME_CODES.AUTHORITY_REVOKED,
      UX_OUTCOME_CODES.OPERATION_DISABLED,
      UX_OUTCOME_CODES.CLIENT_VERSION_UNSUPPORTED,
      UX_OUTCOME_CODES.PROVIDER_DEGRADED,
    ].map(outcomeForCode);
    expect(outcomes).toEqual([...SIDE_STATES]);
    const actions = outcomes.map((o) => OUTCOME_SAFE_ACTION[o]);
    expect(new Set(actions).size).toBe(5);
    expect(ambiguousSideStatePairs()).toEqual([]);

    // Both 503 codes stay distinct because mapping is by code only.
    expect(outcomeForCode('RELEASE_AUTHORITY_UNAVAILABLE')).toBe('disabled');
    expect(outcomeForCode(UX_OUTCOME_CODES.PROVIDER_DEGRADED)).toBe(
      'provider_degraded',
    );

    expect(allowsRepeatMutation('indeterminate')).toBe(false);
    expect(allowsRepeatMutation('provider_degraded')).toBe(false);
    expect(signalProves('provider_accepted', 'provider_settled')).toBe(false);
    expect(signalProves('provider_accepted', 'delivered')).toBe(false);
    expect(signalProves('push_received', 'read')).toBe(false);
    expect(signalProves('interface_online', 'backend_reachable')).toBe(false);
  });

  it('BP-UX-STATUS-CORRECTION-AC-001 Durable intent survives process death and committed corrections are versioned', () => {
    const plan = planRestore(
      [
        {
          intentId: 'i-1',
          catalogueOperationId: 'ATTENDANCE_MARK',
          status: 'pending',
          createdAtMs: NOW - 90_000,
        },
        {
          intentId: 'i-2',
          catalogueOperationId: 'ATTENDANCE_MARK',
          status: 'syncing',
          createdAtMs: NOW - 30_000,
        },
      ],
      NOW,
    );
    expect(plan.restored[0]).toMatchObject({
      semanticStatus: 'pending',
      textStatus: 'Waiting to sync, on this device only',
      ageSeconds: 90,
      recoveryAction: 'wait_for_sync',
      presentsAsSaved: false,
    });
    expect(plan.restored[1].semanticStatus).toBe('pending');
    expect(plan.announcements).toEqual(['2 items not yet saved']);
    expect(plan.hiddenPendingCount).toBe(0);

    const committed: CorrectionVersion = {
      versionId: 'v1',
      aggregate: 'attendance',
      recordId: 'session-1',
      version: 1,
      priorVersionId: null,
      reason: null,
      actorId: 'teacher-1',
      authority: null,
      snapshot: { status: 'absent' },
    };
    expect(undoAllowed('committed')).toBe(false);
    expect(undoAllowed('pending_intent')).toBe(true);
    const missingReason = appendCorrection([committed], {
      newVersionId: 'v2',
      actorId: 'teacher-1',
      authority: 'attendance.session.correct',
      actorAuthorized: true,
      snapshot: { status: 'present' },
    });
    expect(missingReason).toEqual({ ok: false, refusal: 'reason_required' });
    const corrected = appendCorrection([committed], {
      newVersionId: 'v2',
      actorId: 'teacher-1',
      reason: 'Learner arrived late with a note',
      authority: 'attendance.session.correct',
      actorAuthorized: true,
      snapshot: { status: 'present' },
    });
    expect(corrected.ok).toBe(true);
    if (corrected.ok) {
      expect(corrected.history[0]).toBe(committed);
      expect(corrected.appended).toMatchObject({
        version: 2,
        priorVersionId: 'v1',
      });
    }
  });

  it('BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority', () => {
    const unavailable = admission({ releaseState: 'AUTHORITY_UNAVAILABLE' });
    expect(projectNavigation(unavailable)).toEqual([]);
    for (const boundary of ['navigation', 'api', 'deep_link'] as const) {
      expect(decideAtBoundary('SETUP_SCHOOL', unavailable, boundary)).toEqual({
        operationId: 'SETUP_SCHOOL',
        admitted: false,
        reason: 'release_authority_unavailable',
        boundary,
      });
    }
    // A route-classification row or generated type that is not published.
    expect(
      decideAtBoundary('ROUTE_ONLY_OP', admission(), 'deep_link'),
    ).toMatchObject({ admitted: false, reason: 'not_published' });
    // Two operations on one screen are gated independently.
    const oneGranted = admission({
      grantedOperations: new Set(['SETUP_SCHOOL']),
    });
    expect(projectNavigation(oneGranted)).toEqual(['SETUP_SCHOOL']);
    expect(unadmittedExposures(['SETUP_SCHOOL'], oneGranted)).toEqual([]);
  });

  it('BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled', () => {
    expect(projectNavigation(admission())).toEqual(['SETUP_SCHOOL']);
    expect(projectNavigation(admission({ surface: 'native' }))).toEqual([
      'MARK_ATTENDANCE',
    ]);
    for (const op of ['HR_PAYROLL', 'LMS_COURSE', 'CLINIC_VISIT']) {
      for (const boundary of ['navigation', 'api', 'job'] as const) {
        expect(decideAtBoundary(op, admission(), boundary)).toMatchObject({
          admitted: false,
          reason: 'prototype_module',
        });
      }
    }
    expect(
      unadmittedExposures(['SETUP_SCHOOL', 'HR_PAYROLL'], admission()),
    ).toEqual(['HR_PAYROLL']);
  });

  it('BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate', () => {
    const canary = 'bp-canary-7f3e1d';
    expect(evaluateTokenChange(tokenChange(), canary)).toEqual({
      passes: true,
      failures: [],
    });
    const webview = evaluateTokenChange(
      tokenChange({
        addedDependencies: [{ surface: 'native', name: 'webview_flutter' }],
      }),
      canary,
    );
    expect(webview.failures).toEqual([
      { kind: 'webview_dependency', ref: 'webview_flutter' },
    ]);
    const shared = evaluateTokenChange(
      tokenChange({
        webStorageKeys: ['bp.session'],
        nativeStorageKeys: ['bp.session'],
      }),
      canary,
    );
    expect(shared.failures).toEqual([
      { kind: 'shared_storage_key', ref: 'bp.session' },
    ]);
    const base = tokenChange();
    const darkFocus = tokenChange({
      tokens: base.tokens.map((t) =>
        t.name === 'color.focus'
          ? { ...t, values: { ...t.values, dark: '#1a1a1a' } }
          : t,
      ),
    });
    expect(evaluateTokenChange(darkFocus, canary).failures).toEqual([
      { kind: 'inaccessible_variant', ref: 'focus-ring.dark' },
    ]);
    expect(
      evaluateTokenChange(
        tokenChange({ artifacts: [`{"x":"${canary}"}`] }),
        canary,
      ).failures,
    ).toEqual([{ kind: 'credential_canary', ref: 'artifacts' }]);
  });

  it('BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory', () => {
    const graduate = { personId: 'p-grad', graduated: true };
    const guardian = { personId: 'p-guard', guardianOf: ['s-1'] };
    for (const purpose of [
      'directory',
      'fundraising',
      'mentoring',
      'recognition',
    ] as const) {
      for (const person of [graduate, guardian]) {
        expect(evaluateParticipation(person, purpose, [], true, NOW)).toEqual({
          allowed: false,
          refusal: 'no_current_consent',
        });
      }
    }
    expect(implicitEnrolments(['p-grad', 'p-guard'], [], NOW)).toEqual([
      'p-grad',
      'p-guard',
    ]);
    expect(
      resolveAudience('all_parents', 'fundraising', [], true, NOW),
    ).toEqual({ refusal: 'implicit_audience', personIds: [] });
    expect(
      redactContactRow({
        id: 'p-1',
        name: 'A',
        phone: '+254700000000',
        mobile_number: 'x',
      }),
    ).toEqual({ id: 'p-1', name: 'A' });

    const consent = {
      personId: 'p-grad',
      purpose: 'mentoring' as const,
      lawfulBasis: 'consent',
      grantedAtMs: NOW - 1_000,
    };
    expect(
      evaluateParticipation(graduate, 'mentoring', [consent], true, NOW),
    ).toEqual({
      allowed: true,
    });
    expect(
      evaluateParticipation(graduate, 'fundraising', [consent], true, NOW)
        .allowed,
    ).toBe(false);
    const withdrawn = { ...consent, withdrawnAtMs: NOW };
    expect(
      evaluateParticipation(graduate, 'mentoring', [withdrawn], true, NOW),
    ).toEqual({
      allowed: false,
      refusal: 'no_current_consent',
    });
  });

  it('BP-MANUAL-SUPPORT-HANDOFF-AC-001 Manual support cannot bypass tenant, money or custody', () => {
    expect(
      decideHandoffCreate({
        actorGrantedOrganizationId: 'org-a',
        requestedOrganizationId: 'org-a',
        requestedEffects: [],
      }),
    ).toEqual({ ok: true });
    expect(
      decideHandoffCreate({
        actorGrantedOrganizationId: null,
        requestedOrganizationId: 'org-a',
        requestedEffects: [],
      }),
    ).toEqual({ ok: false, refusal: 'actor_not_verified' });
    expect(
      decideHandoffCreate({
        actorGrantedOrganizationId: 'org-a',
        requestedOrganizationId: 'org-b',
        requestedEffects: [],
      }),
    ).toEqual({ ok: false, refusal: 'cross_scope' });
    expect(
      decideHandoffCreate({
        actorGrantedOrganizationId: 'org-a',
        requestedOrganizationId: 'org-a',
        requestedEffects: ['post_money'],
      }),
    ).toEqual({ ok: false, refusal: 'forbidden_effect' });
    expect(decideReconcile('OPEN', 1, 1)).toEqual({ ok: true });
    expect(decideReconcile('RECONCILED', 2, 2)).toEqual({
      ok: false,
      refusal: 'already_reconciled',
    });
    expect(decideReconcile('OPEN', 2, 1)).toEqual({
      ok: false,
      refusal: 'version_conflict',
    });
    expect(unreconciledAgeSeconds('OPEN', NOW - 3_600_000, NOW)).toBe(3600);
    expect(unreconciledAgeSeconds('RECONCILED', NOW - 3_600_000, NOW)).toBe(0);
  });
});
