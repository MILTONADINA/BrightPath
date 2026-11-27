/**
 * Row-named behaviour specs for feature 41 (one case per brief row id).
 */
import { ErrorCode, ERROR_STATUS_MAP } from '../errors/error-codes';
import {
  GLOBAL_CRITERIA,
  MATRIX_SCENARIO_CLASSES,
  OUTCOME_SAFE_ACTION,
  PROTOTYPE_MODULES,
  UI_OUTCOME_CLASSES,
  UX_OUTCOME_CODES,
  VIEW_STATES,
  appendCorrection,
  contrastRatio,
  decideAtBoundary,
  evaluateJourneyPackage,
  evaluateProfileMatrix,
  evaluateTokenChange,
  isProfileDiscoverable,
  outcomeForCode,
  planRestore,
  projectNavigation,
  evaluateParticipation,
  resolveAudience,
  restoreStatus,
  viewStateForList,
} from '../graph-ux-journeys-policy-helper';

const NOW = Date.UTC(2026, 10, 10, 9, 0, 0);

describe('feature 41 rows', () => {
  it('BP-UX-JOURNEY-PACKAGE-001 FR-001 refuses a package that lacks actor context, wireframes, required states and measurable criteria', () => {
    const verdict = evaluateJourneyPackage({ journeyId: 'j', authorId: 'a' });
    expect(verdict.authorizesUi).toBe(false);
    expect(verdict.missing).toEqual(
      expect.arrayContaining([
        'actor_context.actor',
        'wireframes',
        'wireflow',
        'state.degraded',
        'state.error',
        'state.indeterminate',
        'criterion.success',
        'criterion.recovery',
        'approval.product_owner',
      ]),
    );
  });

  it('BP-UX-JOURNEY-PACKAGE-001 FR-002 a prototype is not a package and engineering cannot self-approve', () => {
    const verdict = evaluateJourneyPackage({
      journeyId: 'j',
      authorId: 'eng-1',
      wireframes: [
        {
          stateId: 'error',
          family: 'adverse',
          evidence: { id: 'proto-1', kind: 'prototype' },
        },
      ],
      approvals: [{ role: 'engineering', approverId: 'eng-2' }],
    });
    expect(verdict.missing).toEqual(
      expect.arrayContaining(['wireframes', 'approval.product_owner']),
    );
  });

  it('BP-PROFILE-AC-MATRIX-001 FR-003 requires a cell for every global criterion 001..013', () => {
    expect(GLOBAL_CRITERIA).toHaveLength(13);
    const verdict = evaluateProfileMatrix({
      profileId: 'P',
      journeyCriteria: [],
      cells: [],
      scenarios: [],
    });
    expect(
      verdict.failures
        .filter((f) => f.kind === 'missing_cell')
        .map((f) => f.ref),
    ).toEqual(GLOBAL_CRITERIA);
  });

  it('BP-PROFILE-AC-MATRIX-001 FR-004 requires retained evidence for every named scenario class and keeps unsupported profiles undiscoverable', () => {
    const verdict = evaluateProfileMatrix({
      profileId: 'P',
      journeyCriteria: [],
      cells: [],
      scenarios: [],
    });
    expect(
      verdict.failures
        .filter((f) => f.kind === 'missing_scenario_evidence')
        .map((f) => f.ref),
    ).toEqual([...MATRIX_SCENARIO_CLASSES]);
    expect(isProfileDiscoverable('P', [])).toBe(false);
  });

  it('BP-UX-STATE-MODEL-001 FR-005 declares one explicit view-state model and a failed load is never empty', () => {
    expect(VIEW_STATES).toEqual(
      expect.arrayContaining([
        'not_requested',
        'stale_offline',
        'local_draft',
        'reconciling',
        'retained_for_manual_recovery',
      ]),
    );
    expect(viewStateForList({ ok: false })).not.toBe('empty');
    expect(
      restoreStatus(
        {
          intentId: 'i',
          catalogueOperationId: 'GRADE_ENTER',
          status: 'pending',
          createdAtMs: NOW - 1_000,
        },
        NOW,
      ).presentsAsSaved,
    ).toBe(false);
  });

  it('BP-UX-STATE-MODEL-001 FR-006 registers distinct stable codes and maps each side state by code', () => {
    expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]).toBe(404);
    expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE]).toBe(503);
    expect(ERROR_STATUS_MAP[ErrorCode.CLIENT_VERSION_UNSUPPORTED]).toBe(426);
    expect(ERROR_STATUS_MAP[ErrorCode.PROVIDER_SERVICE_DEGRADED]).toBe(503);
    expect(ERROR_STATUS_MAP[ErrorCode.AUTH_AUTHORITY_REVOKED]).toBe(403);
    expect(ERROR_STATUS_MAP[ErrorCode.AUTH_SESSION_REQUIRED]).toBe(401);
    expect(String(ErrorCode.PROVIDER_SERVICE_DEGRADED)).toBe(
      UX_OUTCOME_CODES.PROVIDER_DEGRADED,
    );
    expect(outcomeForCode(ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE)).toBe(
      'disabled',
    );
    expect(outcomeForCode(ErrorCode.PROVIDER_SERVICE_DEGRADED)).toBe(
      'provider_degraded',
    );
  });

  it('BP-UX-STATUS-CORRECTION-001 FR-007 restores a revoked principal intent as quarantined text status, not a retry', () => {
    const restored = restoreStatus(
      {
        intentId: 'i',
        catalogueOperationId: 'GRADE_ENTER',
        status: 'failed',
        createdAtMs: NOW - 5_000,
      },
      NOW,
      true,
    );
    expect(restored).toMatchObject({
      semanticStatus: 'quarantined',
      ageSeconds: 5,
      recoveryAction: 'contact_school_quarantined',
    });
    expect(restored.textStatus.length).toBeGreaterThan(0);
    const many = planRestore(
      Array.from({ length: 40 }, (_, n) => ({
        intentId: `i-${n}`,
        catalogueOperationId: 'ATTENDANCE_MARK',
        status: 'pending' as const,
        createdAtMs: NOW,
      })),
      NOW,
    );
    expect(many.announcements).toHaveLength(1);
  });

  it('BP-UX-STATUS-CORRECTION-001 FR-008 refuses an unauthorized correction and never rewrites the committed version', () => {
    const committed = {
      versionId: 'p1',
      aggregate: 'payment' as const,
      recordId: 'pay-1',
      version: 1,
      priorVersionId: null,
      reason: null,
      actorId: 'bursar-1',
      authority: null,
      snapshot: { amount_minor: '50000', currency: 'KES' },
    };
    const history = [committed];
    expect(
      appendCorrection(history, {
        newVersionId: 'p2',
        actorId: 'x',
        reason: 'r',
        authority: 'a',
        actorAuthorized: false,
        snapshot: {},
      }),
    ).toEqual({ ok: false, refusal: 'actor_not_authorized' });
    expect(
      appendCorrection([], {
        newVersionId: 'p2',
        actorId: 'x',
        reason: 'r',
        authority: 'a',
        actorAuthorized: true,
        snapshot: {},
      }),
    ).toEqual({ ok: false, refusal: 'not_committed' });
    expect(history).toEqual([committed]);
    const corrected = appendCorrection(history, {
      newVersionId: 'p2',
      actorId: 'bursar-2',
      reason: 'wrong amount',
      authority: 'finance-lead',
      actorAuthorized: true,
      snapshot: { amount_minor: '60000', currency: 'KES' },
    });
    expect(corrected.ok).toBe(true);
    const next = (corrected as { history: unknown[] }).history;
    expect(next).toHaveLength(2);
    expect(next[0]).toEqual(committed);
  });

  it('BP-UX-SURFACE-AUTHORITY-001 FR-009 a role label or route row without publication admits nothing', () => {
    expect(
      projectNavigation({
        releaseState: 'ADMITTED',
        published: [],
        grantedOperations: new Set(['admin', 'ROUTE_ROW_OP']),
        surface: 'portal',
      }),
    ).toEqual([]);
  });

  it('BP-UX-SURFACE-AUTHORITY-001 FR-009 direct URL, deep link and replayed job fail closed unless published and granted', () => {
    const input = {
      releaseState: 'ADMITTED' as const,
      published: [
        { operationId: 'PUBLISHED_UNGRANTED', surfaces: ['portal' as const] },
        { operationId: 'BOTH', surfaces: ['portal' as const] },
      ],
      grantedOperations: new Set(['GRANTED_UNPUBLISHED', 'BOTH']),
      surface: 'portal' as const,
    };
    const boundaries = ['api', 'deep_link', 'job'] as const;
    for (const b of boundaries) {
      const unpublished = decideAtBoundary('GRANTED_UNPUBLISHED', input, b);
      expect(unpublished.admitted).toBe(false);
      expect(unpublished.reason).toBe('not_published');
      const ungranted = decideAtBoundary('PUBLISHED_UNGRANTED', input, b);
      expect(ungranted.admitted).toBe(false);
      expect(ungranted.reason).toBe('capability_not_granted');
      expect(decideAtBoundary('BOTH', input, b).admitted).toBe(true);
    }
    const strip = (d: { boundary: string }) => ({ ...d, boundary: undefined });
    for (const op of ['GRANTED_UNPUBLISHED', 'PUBLISHED_UNGRANTED', 'BOTH']) {
      const base = strip(decideAtBoundary(op, input, 'api'));
      expect(strip(decideAtBoundary(op, input, 'deep_link'))).toEqual(base);
      expect(strip(decideAtBoundary(op, input, 'job'))).toEqual(base);
    }
  });

  it('BP-UX-WORKFLOW-SURFACE-001 FR-010 prototype modules stay denied even when published and granted', () => {
    expect(
      projectNavigation({
        releaseState: 'ADMITTED',
        published: [
          {
            operationId: 'PAY',
            surfaces: ['portal'],
            module: 'finance_payment',
          },
          { operationId: 'BOARD', surfaces: ['portal'], module: 'boarding' },
          {
            operationId: 'TVET',
            surfaces: ['portal'],
            module: 'tertiary_tvet',
          },
        ],
        grantedOperations: new Set(['PAY', 'BOARD', 'TVET']),
        surface: 'portal',
      }),
    ).toEqual([]);
    const admitted = projectNavigation({
      releaseState: 'ADMITTED',
      published: [
        { operationId: 'SETUP', surfaces: ['portal'] },
        { operationId: 'PAY', surfaces: ['portal'], module: 'finance_payment' },
      ],
      grantedOperations: new Set(['SETUP', 'PAY']),
      surface: 'portal',
    });
    expect(JSON.stringify(admitted)).toContain('SETUP');
    expect(JSON.stringify(admitted)).not.toContain('PAY');
    for (const module of PROTOTYPE_MODULES) {
      const input = {
        releaseState: 'ADMITTED' as const,
        published: [
          { operationId: 'PROTO', surfaces: ['portal' as const], module },
        ],
        grantedOperations: new Set(['PROTO']),
        surface: 'portal' as const,
      };
      for (const boundary of [
        'navigation',
        'api',
        'job',
        'deep_link',
      ] as const) {
        const d = decideAtBoundary('PROTO', input, boundary);
        expect(d.admitted).toBe(false);
        expect(d.reason).toBe('prototype_module');
      }
    }
  });

  it('BP-UX-NATIVE-TOKENS-001 FR-011 tokens are semantic only and contrast is computed per WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    const verdict = evaluateTokenChange(
      {
        tokens: [{ name: 'auth.cookie.name', category: 'storage', values: {} }],
        contrastPairs: [],
        addedDependencies: [{ surface: 'web', name: '@capacitor/core' }],
        webStorageKeys: [],
        nativeStorageKeys: [],
        artifacts: [],
      },
      'canary',
    );
    expect(verdict.failures.map((f) => f.kind).sort()).toEqual([
      'credential_coupling',
      'non_semantic_category',
      'webview_dependency',
    ]);
  });

  it('BP-COMMUNITY-CAPABILITY-001 FR-012 refuses implicit audiences for every community purpose', () => {
    for (const purpose of [
      'directory',
      'fundraising',
      'mentoring',
      'recognition',
      'publication',
    ] as const) {
      expect(
        resolveAudience('all_parents', purpose, [], true, NOW).refusal,
      ).toBe('implicit_audience');
    }
    const person = { personId: 'p1' };
    const consents = [
      {
        personId: 'p1',
        purpose: 'directory' as const,
        lawfulBasis: 'consent',
        grantedAtMs: NOW - 1000,
      },
    ];
    expect(
      evaluateParticipation(person, 'directory', consents, true, NOW).allowed,
    ).toBe(true);
    expect(
      evaluateParticipation(person, 'fundraising', consents, true, NOW),
    ).toEqual({ allowed: false, refusal: 'no_current_consent' });
    expect(
      evaluateParticipation(
        person,
        'directory',
        [{ ...consents[0], withdrawnAtMs: NOW - 1 }],
        true,
        NOW,
      ),
    ).toEqual({ allowed: false, refusal: 'no_current_consent' });
  });

  it('US-41.1 a complete package unblocks only once every missing element is supplied', () => {
    expect(
      evaluateJourneyPackage({ journeyId: 'j', authorId: 'a' }).dependentUiTask,
    ).toBe('blocked');
  });

  it('US-41.2 an N/A without approver is a blanket exclusion', () => {
    const verdict = evaluateProfileMatrix({
      profileId: 'P',
      journeyCriteria: [],
      cells: GLOBAL_CRITERIA.map((criterionId) => ({
        criterionId,
        applicability: 'N/A' as const,
        reason: 'No provider enabled in this profile',
        evidenceRef: 'receipt-1',
      })),
      scenarios: [],
    });
    expect(
      verdict.failures.filter((f) => f.kind === 'blanket_na'),
    ).toHaveLength(13);
  });

  it('US-41.3 every outcome class has exactly one safe action', () => {
    expect(Array.from(UI_OUTCOME_CLASSES).length).toBeGreaterThan(0);
    for (const outcome of UI_OUTCOME_CLASSES) {
      expect(OUTCOME_SAFE_ACTION[outcome]).toBeDefined();
    }
  });

  it('US-41.4 a committed intent is the only restored status shown as saved', () => {
    const plan = planRestore(
      [
        {
          intentId: 'a',
          catalogueOperationId: 'X',
          status: 'committed',
          createdAtMs: NOW,
        },
        {
          intentId: 'b',
          catalogueOperationId: 'X',
          status: 'indeterminate',
          createdAtMs: NOW,
        },
      ],
      NOW,
    );
    expect(plan.restored.map((r) => r.presentsAsSaved)).toEqual([true, false]);
    expect(plan.restored[1].recoveryAction).toBe('reconcile_outcome');
  });

  it('US-41.5 an unavailable release authority projects nothing on any surface', () => {
    for (const surface of ['portal', 'native', 'pwa'] as const) {
      expect(
        projectNavigation({
          releaseState: 'AUTHORITY_UNAVAILABLE',
          published: [{ operationId: 'A', surfaces: [surface] }],
          grantedOperations: new Set(['A']),
          surface,
        }),
      ).toEqual([]);
    }
  });

  it('US-41.6 a shared web/native storage key fails the token gate', () => {
    const verdict = evaluateTokenChange(
      {
        tokens: [],
        contrastPairs: [],
        addedDependencies: [],
        webStorageKeys: ['bp.auth'],
        nativeStorageKeys: ['bp.auth'],
        artifacts: [],
      },
      'canary',
    );
    expect(verdict.passes).toBe(false);
  });

  it('US-41.7 a consent for one purpose does not admit another', () => {
    const consents = [
      {
        personId: 'p',
        purpose: 'recognition' as const,
        lawfulBasis: 'consent',
        grantedAtMs: NOW - 1,
      },
    ];
    expect(
      resolveAudience([{ personId: 'p' }], 'fundraising', consents, true, NOW)
        .personIds,
    ).toEqual([]);
    expect(
      resolveAudience([{ personId: 'p' }], 'recognition', consents, true, NOW)
        .personIds,
    ).toEqual(['p']);
  });
});
