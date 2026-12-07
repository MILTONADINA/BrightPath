import {
  admitEmission,
  evaluateSignalHealth,
  evaluateSlo,
  isIdentifierLabel,
  scrubText,
  telemetryAdmitted,
  validateSignalDefinition,
  SignalDefinition,
  TelemetryInventory,
} from './telemetry-inventory.helper';
import {
  TELEMETRY_RELEASE_MANIFEST,
  presentTelemetryKeys,
} from './telemetry-release-manifest';
import {
  AnalyticsCollectionState,
  AnalyticsEventInventoryEntry,
  eventAllowed,
  lmsAggregateVisible,
  replayQueuedEvents,
} from './analytics-event-policy.helper';
import {
  CrashCaptureGate,
  crashCollectionAdmitted,
  minimiseSentryEvent,
  redactDiagnostic,
  replayQueuedCrashes,
} from './crash-diagnostic.helper';
import { consentValid, queuedProcessingAdmitted } from './consent-scope.helper';
import {
  anonymizationAllowed,
  suppressSmallCohorts,
} from './disclosure-analysis.helper';
import {
  intakeAcknowledgement,
  requesterAuthorityAllowed,
  rightsCaseDedupeKey,
  rightsCaseIdentity,
  rightsDeadline,
  rightsTransitionAllowed,
  rightsClosable,
} from './rights-case-policy.helper';
import { RIGHTS_CASE_VIEW_SELECT } from './rights-case-view.select';
import { closeRightsCase } from './rights-case-closure-helper';
import { RightsCaseExportService } from './rights-case-export.service';
import {
  ACCESS_EXPORT_VIEW,
  capabilityTokenDigest,
  copyStatesFromWorkItems,
  withheldWithBasis,
} from './rights-case-export-helper';
import {
  buildAccessExport,
  buildErasurePlan,
  correctionIsAppend,
  exportCapabilityUsable,
} from './rights-fulfilment.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const signal: SignalDefinition = {
  name: 'attendance_commit_latency',
  journey: 'attendance.commit',
  purpose: 'detect slow attendance commits',
  source: 'backend request handler',
  fields: ['outcome_code'],
  derivations: 'p95 over 5 minutes',
  unit: 'ms',
  labels: [{ name: 'outcome', values: ['success', 'failure'] }],
  sampling: 'all requests',
  correlation: 'TENANT_AND_OPERATION_LOG_FIELDS',
  redaction: 'scrubText',
  access: 'platform operators',
  retentionPolicyRef: 'policy:telemetry-retention:v1',
  residency: 'platform region',
  provider: 'vercel-runtime-logs',
  threshold: 'p95 > 2000 ms for 10 minutes',
  owner: 'on-call',
  runbook: 'docs/ops/runbooks/attendance-commit.md',
  missingAfterSeconds: 600,
};
const inv = (kind: TelemetryInventory['kind']): TelemetryInventory => ({
  kind,
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: `receipt:${kind}:1`,
  purpose: 'p',
  lawfulBasis: 'consent',
  approvedFields: ['step'],
  retentionPolicyRef: 'policy:x:v1',
  provider: 'prov',
  residency: 'region',
  killSwitchKey: `${kind}_KEY`,
  owner: 'owner',
});

describe('BP-OPS-TELEMETRY-001 FR-001 signal inventory entry is mandatory', () => {
  it('BP-OPS-TELEMETRY-001 FR-001 a definition missing any inventory field is not releasable, a complete one is', () => {
    expect(validateSignalDefinition(signal)).toEqual([]);
    for (const f of ['owner', 'runbook', 'threshold', 'retentionPolicyRef']) {
      const defects = validateSignalDefinition({ ...signal, [f]: '' });
      expect(defects.length).toBeGreaterThan(0);
    }
  });
});

describe('BP-OPS-TELEMETRY-001 FR-002 bounded labels, scrubbed content', () => {
  it('BP-OPS-TELEMETRY-001 FR-002 ids are never labels and credentials/PII never reach the emission', () => {
    expect(isIdentifierLabel('tenant_id')).toBe(true);
    expect(isIdentifierLabel('outcome')).toBe(false);
    const bad = admitEmission(
      {
        signal: signal.name,
        unit: 'ms',
        outcome: 'SUCCESS',
        value: 1,
        labels: { student_id: 'a' },
        fields: {},
      },
      [signal],
    );
    expect(bad.ok).toBe(false);
    const ok = admitEmission(
      {
        signal: signal.name,
        unit: 'ms',
        outcome: 'SUCCESS',
        value: 1,
        labels: { outcome: 'success' },
        fields: {
          outcome_code: 'x Bearer abcdefghijklmnop',
          body: 'child name',
        },
      },
      [signal],
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(JSON.stringify(ok.emission)).not.toMatch(
        /abcdefghijklmnop|child name/,
      );
    }
    expect(scrubText('a@b.co')).not.toContain('a@b.co');
  });
});

describe('BP-OPS-TELEMETRY-001 FR-003 outage is visible, never a healthy SLO', () => {
  it('BP-OPS-TELEMETRY-001 FR-003 a missing or stale signal is MISSING with owner and runbook and the SLO is UNKNOWN', () => {
    const missing = evaluateSignalHealth(signal, null, NOW);
    expect(missing).toMatchObject({
      state: 'MISSING',
      owner: 'on-call',
      runbook: signal.runbook,
    });
    expect(evaluateSlo(missing, 100, 100, 0.99)).toEqual({
      state: 'UNKNOWN',
      reason: 'SIGNAL_MISSING',
    });
    const stale = evaluateSignalHealth(
      signal,
      new Date(NOW.getTime() - 601_000),
      NOW,
    );
    expect(stale.state).toBe('MISSING');
    const live = evaluateSignalHealth(signal, NOW, NOW);
    expect(evaluateSlo(live, 0, 0, 0.99).state).toBe('UNKNOWN');
    expect(evaluateSlo(live, 50, 100, 0.99).state).not.toBe('MET');
  });
});

describe('BP-ANALYTICS-EVENT-001 FR-004 / FR-005 / FR-006', () => {
  const entry: AnalyticsEventInventoryEntry = {
    eventName: 'onboarding_step_completed',
    version: 1,
    category: 'PRODUCT',
    purpose: 'improve onboarding',
    lawfulBasis: { kind: 'CONSENT' },
    minimumFields: ['step'],
    subjectAudience: 'adult staff',
    retentionPolicyRef: 'policy:analytics:v1',
    offlineBehaviour: 'DROP',
    aggregationThreshold: 10,
    killSwitchActive: false,
  };
  const st = (
    over: Partial<AnalyticsCollectionState> = {},
  ): AnalyticsCollectionState => ({
    inventories: [inv('ANALYTICS')],
    presentKeys: new Set(['ANALYTICS_KEY']),
    events: [entry],
    subject: { consent: 'GRANTED', isMinor: false, deleted: false },
    offline: false,
    providerAvailable: true,
    ...over,
  });
  const ev = {
    eventName: entry.eventName,
    fields: { step: 'a', email: 'x@y.z' },
  };

  it('BP-ANALYTICS-EVENT-001 FR-004 collects only inventoried events with minimum fields; operational approval or SDK presence grants nothing', () => {
    expect(eventAllowed(ev, st())).toMatchObject({
      allowed: true,
      fields: { step: 'a' },
    });
    expect(
      eventAllowed(ev, st({ inventories: [inv('OPERATIONAL')] })),
    ).toMatchObject({ allowed: false });
    expect(
      eventAllowed({ eventName: 'sdk_auto', fields: {} }, st()).allowed,
    ).toBe(false);
    expect(eventAllowed(ev, st({ presentKeys: new Set() })).allowed).toBe(
      false,
    );
    expect(
      telemetryAdmitted(
        'ANALYTICS',
        TELEMETRY_RELEASE_MANIFEST,
        new Set(['ANALYTICS_KEY']),
      ).admitted,
    ).toBe(false);
  });
  it('BP-ANALYTICS-EVENT-001 FR-005 withdrawn, minor, offline, outage and deleted emit nothing and replay obeys withdrawal', () => {
    const cases: AnalyticsCollectionState[] = [
      st({ subject: { consent: 'WITHDRAWN', isMinor: false, deleted: false } }),
      st({ subject: { consent: 'GRANTED', isMinor: true, deleted: false } }),
      st({ subject: { consent: 'GRANTED', isMinor: false, deleted: true } }),
      st({ offline: true }),
      st({ providerAvailable: false }),
    ];
    for (const c of cases) expect(eventAllowed(ev, c).allowed).toBe(false);
    const queue = [
      { event: ev, enqueuedAt: NOW },
      { event: ev, enqueuedAt: NOW },
    ];
    expect(replayQueuedEvents(queue, cases[0])).toEqual({
      send: [],
      dropped: 2,
    });
    expect(replayQueuedEvents(queue, st()).send).toHaveLength(2);
  });
  it('BP-ANALYTICS-EVENT-001 FR-006 grade, health, payment, fingerprint, root and source-map data are denied by default', () => {
    for (const f of [
      'grade_value',
      'health_note',
      'device_fingerprint',
      'source_map',
      'is_rooted',
    ]) {
      expect(
        eventAllowed(
          { eventName: entry.eventName, fields: { step: 'a', [f]: 'v' } },
          st(),
        ),
      ).toEqual({
        allowed: false,
        code: 'ANALYTICS.DATA_CLASS.DENIED',
      });
    }
    expect(
      eventAllowed(
        {
          eventName: entry.eventName,
          fields: { step: 'a' },
          dataClasses: ['PAYMENT'],
        },
        st(),
      ).allowed,
    ).toBe(false);
    expect(
      eventAllowed(
        { eventName: 'lms_lesson_opened', fields: { lesson_template: 't' } },
        st(),
      ).allowed,
    ).toBe(false);
  });
});

describe('BP-BLUEPRINT-0434-CONSENT-001 FR-007 / FR-008 / BP-BLUEPRINT-0434-DISCLOSURE-001 FR-009', () => {
  const grant = {
    subjectRef: 'l1',
    grantorRef: 'g1',
    authority: 'REPRESENTATIVE' as const,
    representativeRelationshipCurrent: true,
    ageBasis: 'MINOR' as const,
    purpose: 'photo.pub',
    fields: ['photo', 'name'],
    audience: 'school',
    noticeVersion: 'n3',
    grantedAt: new Date('2026-11-01T00:00:00Z'),
    withdrawnAt: null,
  };
  const req = {
    purpose: 'photo.pub',
    fields: ['photo'],
    audience: 'school',
    noticeVersion: 'n3',
  };
  const queued = {
    purpose: 'photo.pub',
    fields: ['photo'],
    audience: 'school',
    noticeVersionAtEnqueue: 'n3',
    grantorRefAtEnqueue: 'g1',
    lawfulException: null,
  };
  it('BP-BLUEPRINT-0434-CONSENT-001 FR-007 requires exact purpose, field, audience, notice and correct authority; never invents a grant', () => {
    expect(consentValid(grant, req, NOW)).toEqual({ valid: true });
    expect(
      consentValid(grant, { ...req, purpose: 'other' }, NOW),
    ).toMatchObject({ valid: false });
    expect(
      consentValid(grant, { ...req, fields: ['health'] }, NOW),
    ).toMatchObject({ valid: false });
    expect(
      consentValid(grant, { ...req, audience: 'public' }, NOW),
    ).toMatchObject({ valid: false });
    expect(
      consentValid(grant, { ...req, noticeVersion: 'n4' }, NOW),
    ).toMatchObject({ valid: false });
    expect(
      consentValid({ ...grant, authority: 'SELF' as never }, req, NOW),
    ).toMatchObject({ valid: false });
    expect(
      consentValid(
        { ...grant, representativeRelationshipCurrent: false },
        req,
        NOW,
      ).valid,
    ).toBe(false);
    expect(
      consentValid({ ...grant, ageBasis: 'UNKNOWN' }, req, NOW).valid,
    ).toBe(false);
    expect(consentValid(null, req, NOW)).toMatchObject({
      valid: false,
      code: 'CONSENT.GRANT.ABSENT',
    });
  });
  it('BP-BLUEPRINT-0434-CONSENT-001 FR-008 queued processing re-checks the grant: withdrawal and changed authority stop it, an explicit lawful exception stays explicit', () => {
    expect(queuedProcessingAdmitted(grant, queued, NOW)).toEqual({
      run: true,
      basis: 'CONSENT',
    });
    const withdrawn = {
      ...grant,
      withdrawnAt: new Date('2026-11-09T00:00:00Z'),
    };
    expect(queuedProcessingAdmitted(withdrawn, queued, NOW)).toEqual({
      run: false,
      code: 'CONSENT.GRANT.WITHDRAWN',
    });
    expect(
      queuedProcessingAdmitted({ ...grant, grantorRef: 'g2' }, queued, NOW).run,
    ).toBe(false);
    expect(
      queuedProcessingAdmitted({ ...grant, purpose: 'other' }, queued, NOW).run,
    ).toBe(false);
    const ex = {
      ...queued,
      lawfulException: {
        ref: 'legal:1',
        purpose: 'photo.pub',
        authorisedBy: 'dpo',
      },
    };
    expect(queuedProcessingAdmitted(withdrawn, ex, NOW)).toMatchObject({
      run: true,
      basis: 'LAWFUL_EXCEPTION',
    });
  });
  it('BP-BLUEPRINT-0434-DISCLOSURE-001 FR-009 anonymized label needs an independently reviewed analysis; small cohorts are suppressed with exact denominators', () => {
    const analysis = {
      projectionId: 'p',
      version: 1,
      cohortRef: 'c',
      fields: ['a'],
      joins: ['j'],
      recipientContext: 'leadership',
      repeatedQueryBound: 3,
      minimumCohort: 10,
      authorRef: 'x',
      reviewerRef: 'y',
      outcome: 'APPROVED' as const,
    };
    const r = {
      projectionId: 'p',
      cohortRef: 'c',
      fields: ['a'],
      joins: ['j'],
      recipientContext: 'leadership',
      priorOverlappingQueries: 0,
    };
    expect(anonymizationAllowed(analysis, r)).toEqual({
      label: 'ANONYMIZED',
      minimumCohort: 10,
    });
    expect(anonymizationAllowed(null, r)).toMatchObject({
      label: 'RESTRICTED',
    });
    expect(
      anonymizationAllowed({ ...analysis, reviewerRef: 'x' }, r),
    ).toMatchObject({ label: 'RESTRICTED' });
    expect(
      anonymizationAllowed(analysis, { ...r, joins: ['k'] }),
    ).toMatchObject({ label: 'RESTRICTED' });
    const s = suppressSmallCohorts(
      [
        { key: 'a', count: 3 },
        { key: 'b', count: 40 },
        { key: 'c', count: 12 },
      ],
      10,
    );
    expect(s.cells.find((c) => c.key === 'a')?.suppressed).toBe(true);
    expect(s.denominator).toBe(55);
  });
});

describe('BP-CRASH-EVENT-001 FR-010 / FR-011', () => {
  const canaries = [
    'canary-pw-Zx91',
    'canary@example.com',
    'Learner Canary Child',
  ];
  it('BP-CRASH-EVENT-001 FR-010 crash diagnostic carries only class, stack, route template, release and opaque ids', () => {
    const err = new TypeError(`bad ${canaries.join(' ')}`);
    err.stack = `TypeError: bad ${canaries.join(' ')}\n    at S.save (/app/dist/s.js:1:2)`;
    const d = redactDiagnostic({
      error: err,
      path: '/api/v1/assessments/123/grades?e=canary@example.com',
      releaseSha: 'a'.repeat(40),
    });
    for (const c of canaries) expect(JSON.stringify(d)).not.toContain(c);
    expect(Object.keys(d).sort()).toEqual([
      'exceptionClass',
      'frames',
      'opaqueIds',
      'releaseSha',
      'routeTemplate',
    ]);
    expect(d.routeTemplate).toBe('/api/v1/assessments/:id/grades');
    const ev = minimiseSentryEvent({
      message: 'canary-pw-Zx91',
      request: { data: 'x' },
      breadcrumbs: [{ message: 'b' }],
      extra: { a: 1 },
      user: { email: 'canary@example.com' },
      exception: { values: [{ type: 'Error', value: 'canary-pw-Zx91' }] },
    } as never);
    expect(JSON.stringify(ev)).not.toMatch(
      /canary-pw-Zx91|canary@example.com|breadcrumbs"\s*:\s*\[\s*\{/,
    );
  });
  it('BP-CRASH-EVENT-001 FR-011 operational approval never enables crash, withdrawal stops replay, class canaries denied', () => {
    const d = redactDiagnostic({ error: new Error('x') });
    const keys = new Set(['CRASH_KEY']);
    expect(
      crashCollectionAdmitted(d, [], [inv('OPERATIONAL')], keys, false),
    ).toMatchObject({ collect: false });
    expect(
      crashCollectionAdmitted(d, [], [inv('CRASH')], keys, false).collect,
    ).toBe(true);
    expect(
      crashCollectionAdmitted(d, [], [inv('CRASH')], new Set(), false).collect,
    ).toBe(false);
    expect(
      crashCollectionAdmitted(d, [], [inv('CRASH')], keys, true).collect,
    ).toBe(false);
    for (const f of [
      'grade_value',
      'health_record',
      'device_fingerprint',
      'source_map',
    ]) {
      expect(
        crashCollectionAdmitted(d, [f], [inv('CRASH')], keys, false).collect,
      ).toBe(false);
    }
    expect(replayQueuedCrashes([1, 2], true, () => true)).toEqual({
      send: [],
      dropped: 2,
    });
  });
});

describe('BP-PRIVACY-RIGHTS-001 FR-012 / FR-013 / FR-014', () => {
  const T1 = '11111111-1111-4111-8111-111111111111';
  const T2 = '22222222-2222-4222-8222-222222222222';
  it('BP-PRIVACY-RIGHTS-001 FR-012 a rights case is a closing state machine and only closes when every work item is done or lawfully excepted', () => {
    expect(rightsTransitionAllowed('RECEIVED', 'DECIDED')).toBe(true);
    expect(rightsTransitionAllowed('CLOSED', 'FULFILLING')).toBe(false);
    expect(
      rightsClosable([
        { store: 'DATABASE', state: 'DONE', lawfulExceptionRef: null },
      ]),
    ).toEqual({ closable: true });
    expect(
      rightsClosable([
        { store: 'PROVIDER', state: 'FAILED', lawfulExceptionRef: null },
      ]),
    ).toMatchObject({ closable: false });
  });
  it('BP-PRIVACY-RIGHTS-001 FR-013 operations are separate and erasure preserves immutable facts and stays open on failure', () => {
    expect(
      correctionIsAppend({ kind: 'UPDATE_IN_PLACE', domain: 'MONEY' }),
    ).toMatchObject({ append: false });
    expect(correctionIsAppend({ kind: 'DELETE_ALL' })).toMatchObject({
      append: false,
    });
    expect(
      correctionIsAppend({
        kind: 'APPEND_SUPERSEDING',
        supersededFactRef: 'a',
        newFactRef: 'b',
        reason: 'r',
      }),
    ).toEqual({ append: true });
    const plan = buildErasurePlan([
      { store: 'BACKUP', basisRef: 'retention:fin:v1' },
    ]);
    expect(plan.find((p) => p.store === 'BACKUP')).toMatchObject({
      state: 'EXCEPTED',
      lawfulExceptionRef: 'retention:fin:v1',
    });
    expect(rightsClosable(plan).closable).toBe(false);
  });
  it('BP-PRIVACY-RIGHTS-001 FR-014 intake is identity-opaque, one case identity, and the clock comes only from the jurisdiction policy', () => {
    const k = rightsCaseDedupeKey(T1, ' Ann@School.example ', 'ACCESS');
    expect(k).toBe(rightsCaseDedupeKey(T1, 'ann@school.example', 'ACCESS'));
    expect(rightsCaseDedupeKey(T2, 'ann@school.example', 'ACCESS')).not.toBe(k);
    expect(
      rightsCaseIdentity(k, [{ id: 'c1', dedupeKey: k, status: 'RECEIVED' }]),
    ).toEqual({ action: 'REUSE', caseId: 'c1' });
    expect(intakeAcknowledgement('a')).toEqual({
      ...intakeAcknowledgement('b'),
      caseRef: intakeAcknowledgement('a').caseRef,
    });
    expect(requesterAuthorityAllowed('UNRELATED', 'ev')).toEqual({
      allowed: false,
      code: 'RIGHTS.SUBJECT.UNRESOLVED',
    });
    const intake = new Date('2026-11-01T00:00:00Z');
    expect(rightsDeadline(null, intake, null)).toMatchObject({
      state: 'UNDEFINED',
    });
    expect(
      rightsDeadline(
        { policyVersion: 'p', clockOrigin: 'INTAKE', responseDays: 14 },
        intake,
        null,
      ),
    ).toMatchObject({
      state: 'RUNNING',
      deadline: new Date('2026-11-15T00:00:00Z'),
    });
  });
});

describe('BP-RIGHTS-ACCESS-001 FR-015 access export', () => {
  it('BP-RIGHTS-ACCESS-001 FR-015 redacts third parties, reports partial and legal-hold copies, is stable and the capability is single-use bound to requester and case', () => {
    const records = [
      {
        source: 's',
        recordId: 'r',
        fieldOwners: { name: 'subj', sib: 'other' },
        fields: { name: 'Subject', sib: 'Third Party' },
      },
    ];
    const copies = [
      { copy: 'p', store: 'PROVIDER' as const, state: 'PARTIAL' as const },
      { copy: 'b', store: 'BACKUP' as const, state: 'LEGAL_HOLD' as const },
    ];
    const a = buildAccessExport('subj', records, copies);
    expect(JSON.stringify(a)).not.toContain('Third Party');
    expect(a.copies.map((c) => c.state)).toEqual(['PARTIAL', 'LEGAL_HOLD']);
    expect(buildAccessExport('subj', records, copies).digest).toBe(a.digest);
    const cap = {
      tokenDigest: 'd',
      caseId: 'c',
      requesterRef: 'u',
      expiresAt: new Date(NOW.getTime() + 60_000),
      consumedAt: null,
    };
    expect(exportCapabilityUsable(cap, 'd', 'u', 'c', NOW)).toEqual({
      ok: true,
    });
    expect(
      exportCapabilityUsable(cap, 'd', 'unrelated-guardian', 'c', NOW).ok,
    ).toBe(false);
    expect(
      exportCapabilityUsable({ ...cap, consumedAt: NOW }, 'd', 'u', 'c', NOW)
        .ok,
    ).toBe(false);
  });
});

const FIX_TENANT = '11111111-1111-4111-8111-111111111111';
const FIX_ACTOR = {
  tenantId: FIX_TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: true, organizationIds: [] as string[] },
};

describe('review fixes: FR-006 replay stays off and the LMS metric follows its rules', () => {
  it('BP-ANALYTICS-EVENT-001 FR-006 REPLAY is never admitted, even with every other kind approved and keyed, and the release manifest has no REPLAY or ANALYTICS', () => {
    const others = [inv('OPERATIONAL'), inv('ANALYTICS'), inv('CRASH')];
    const keys = new Set(['OPERATIONAL_KEY', 'ANALYTICS_KEY', 'CRASH_KEY']);
    expect(telemetryAdmitted('REPLAY', others, keys)).toEqual({
      admitted: false,
      code: 'TELEMETRY.INVENTORY.MISSING',
      missingKind: 'REPLAY',
    });
    const all = new Set(TELEMETRY_RELEASE_MANIFEST.map((i) => i.killSwitchKey));
    expect(
      telemetryAdmitted('REPLAY', TELEMETRY_RELEASE_MANIFEST, all).admitted,
    ).toBe(false);
    expect(TELEMETRY_RELEASE_MANIFEST.map((i) => i.kind)).not.toContain(
      'REPLAY',
    );
  });
  it('BP-ANALYTICS-EVENT-001 FR-006 an LMS aggregate shows only at or above its inventoried cohort minimum; a zero minimum never shows', () => {
    const lms: AnalyticsEventInventoryEntry = {
      eventName: 'lms_lesson_opened',
      version: 1,
      category: 'LMS',
      purpose: 'p',
      lawfulBasis: { kind: 'CONSENT' },
      minimumFields: ['lesson_template'],
      subjectAudience: 'learners',
      retentionPolicyRef: 'policy:analytics:v1',
      offlineBehaviour: 'DROP',
      aggregationThreshold: 10,
      killSwitchActive: false,
    };
    expect(lmsAggregateVisible(lms, 9)).toBe(false);
    expect(lmsAggregateVisible(lms, 10)).toBe(true);
    expect(lmsAggregateVisible({ ...lms, aggregationThreshold: 0 }, 50)).toBe(
      false,
    );
    expect(lmsAggregateVisible({ ...lms, category: 'PRODUCT' }, 1)).toBe(true);
  });
});

describe('review fixes: FR-010 environment, provider routing and per-provider kill switch', () => {
  it('BP-CRASH-EVENT-001 FR-010 the production manifest routes CRASH to sentry on SENTRY_DSN and OPERATIONAL to runtime logs on a different key; each key kills only its own kind; neither is released unapproved', () => {
    const crash = TELEMETRY_RELEASE_MANIFEST.find((i) => i.kind === 'CRASH');
    const ops = TELEMETRY_RELEASE_MANIFEST.find(
      (i) => i.kind === 'OPERATIONAL',
    );
    expect(crash).toMatchObject({
      provider: 'sentry',
      killSwitchKey: 'SENTRY_DSN',
    });
    expect(ops).toMatchObject({
      provider: 'vercel-runtime-logs',
      killSwitchKey: 'VERCEL',
    });
    expect(crash?.status).toBe('DRAFT');
    expect([
      ...presentTelemetryKeys({ SENTRY_DSN: 'dsn', VERCEL: '' }),
    ]).toEqual(['SENTRY_DSN']);
    const approved = TELEMETRY_RELEASE_MANIFEST.map((i) => ({
      ...i,
      status: 'APPROVED' as const,
      approvalReceiptRef: 'r',
    }));
    const onlyOps = presentTelemetryKeys({ VERCEL: '1' }, approved);
    expect(telemetryAdmitted('CRASH', approved, onlyOps)).toMatchObject({
      admitted: false,
      code: 'TELEMETRY.INVENTORY.KILLED',
    });
    expect(telemetryAdmitted('OPERATIONAL', approved, onlyOps).admitted).toBe(
      true,
    );
    expect(
      telemetryAdmitted(
        'CRASH',
        TELEMETRY_RELEASE_MANIFEST,
        presentTelemetryKeys({ SENTRY_DSN: 'dsn' }),
      ).admitted,
    ).toBe(false);
  });
  it('BP-CRASH-EVENT-001 FR-010 the live capture gate follows the injected environment: key present admits, key removed kills at once', () => {
    const counts: string[] = [];
    let env: Record<string, string | undefined> = { SENTRY_DSN: 'dsn' };
    const gate = new CrashCaptureGate(
      [{ ...inv('CRASH'), provider: 'sentry', killSwitchKey: 'SENTRY_DSN' }],
      (o) => counts.push(o),
      () => env,
    );
    expect(gate.crashAdmitted()).toBe(true);
    env = {};
    expect(gate.crashAdmitted()).toBe(false);
    expect(gate.filterEvent({ message: 'x' })).toBeNull();
    expect(counts).toContain('denied');
  });
});

describe('review fixes: FR-012 the rights case record carries the required fields', () => {
  it('BP-PRIVACY-RIGHTS-001 FR-012 the case view exposes identity/authority, jurisdiction and policy version, decision and reason, appeal and version, and never the subject digest', () => {
    for (const k of [
      'requester_authority',
      'subject_ref',
      'identity_verified_at',
      'jurisdiction_policy_version',
      'clock_origin_at',
      'deadline_at',
      'decision',
      'decision_reason',
      'appeal_reason',
      'version',
      'closed_at',
    ]) {
      expect(RIGHTS_CASE_VIEW_SELECT).toHaveProperty(k, true);
    }
    expect(RIGHTS_CASE_VIEW_SELECT).not.toHaveProperty('subject_digest');
    expect(RIGHTS_CASE_VIEW_SELECT).not.toHaveProperty('dedupe_key');
  });
  it('BP-PRIVACY-RIGHTS-001 FR-012 closure writes a receipt with the copy-by-copy inventory, lawful exception ref, notice, appeal path and issuer, audited in the same transaction', async () => {
    const tx = {
      rights_cases: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c1',
          status: 'FULFILLING',
          case_type: 'ERASURE',
          decision: 'GRANTED',
          version: 1,
          organization_id: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      rights_work_items: {
        findMany: jest.fn().mockResolvedValue([
          { store: 'DATABASE', state: 'DONE', lawful_exception_ref: null },
          {
            store: 'BACKUP',
            state: 'EXCEPTED',
            lawful_exception_ref: 'HOLD-1',
          },
        ]),
      },
      rights_receipts: { create: jest.fn().mockResolvedValue({}) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const out = await closeRightsCase(tx as never, FIX_ACTOR, 'c1', {
      expected_version: 1,
      notice: 'notice text',
      appeal_path: 'appeal path',
    } as never);
    expect(out).toMatchObject({ status: 'CLOSED' });
    const data = tx.rights_receipts.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: FIX_TENANT,
      case_id: 'c1',
      notice: 'notice text',
      appeal_path: 'appeal path',
      issued_by: FIX_ACTOR.userId,
      copies: [
        { store: 'DATABASE', state: 'DONE', lawful_exception_ref: null },
        { store: 'BACKUP', state: 'EXCEPTED', lawful_exception_ref: 'HOLD-1' },
      ],
    });
    expect(data.closed_at).toBeInstanceOf(Date);
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'privacy.rights_case.closed',
    );
  });
});

describe('review fixes: FR-015 lawful denial, legal-hold receipt, no inline payload, audited delivery', () => {
  it('BP-RIGHTS-ACCESS-001 FR-015 a lawful denial lists the field with its basis and no value, and the stored manifest view has no inline records', () => {
    const recs = [
      {
        source: 's',
        recordId: 'r',
        fieldOwners: { name: 'subj', note: 'subj' },
        fields: { name: 'Subject', note: 'secret-note' },
        lawfullyWithheldFields: ['note'],
      },
    ];
    const a = buildAccessExport('subj', recs, []);
    expect(a.records[0].fields).toEqual({ name: 'Subject' });
    const w = withheldWithBasis(a, [
      { source: 's', field: 'note', basis_ref: 'LAW-1' },
    ]);
    expect(w).toEqual([{ source: 's', field: 'note', basis_ref: 'LAW-1' }]);
    expect(JSON.stringify(w)).not.toContain('secret-note');
    expect(ACCESS_EXPORT_VIEW).not.toHaveProperty('records');
    expect(ACCESS_EXPORT_VIEW).toHaveProperty('appeal_path', true);
    expect(ACCESS_EXPORT_VIEW).toHaveProperty('digest', true);
  });
  it('BP-RIGHTS-ACCESS-001 FR-015 a legal-hold store is a LEGAL_HOLD copy and a partial provider copy is PARTIAL, never hidden', () => {
    expect(
      copyStatesFromWorkItems([
        { store: 'DATABASE', state: 'DONE' },
        { store: 'PROVIDER', state: 'FAILED' },
        { store: 'BACKUP', state: 'EXCEPTED' },
      ]).map((c) => `${c.store}:${c.state}`),
    ).toEqual(['BACKUP:LEGAL_HOLD', 'DATABASE:COMPLETE', 'PROVIDER:PARTIAL']);
  });
  it('BP-RIGHTS-ACCESS-001 FR-015 issuance returns a capability token and no payload, stores only its digest, and is audited', async () => {
    const created: Record<string, unknown>[] = [];
    const db = {
      rights_cases: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c1',
          organization_id: null,
          case_type: 'ACCESS',
          status: 'FULFILLING',
          decision: 'GRANTED',
          requester_authority: 'SUBJECT',
          requester_ref: null,
          subject_ref: 'subj',
          identity_verified_at: new Date('2026-11-01T00:00:00Z'),
        }),
      },
      rights_access_exports: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'e1',
          case_id: 'c1',
          digest: 'd'.repeat(64),
          record_count: 1,
          redacted_third_party_fields: 0,
          withheld: [],
          copies: [],
          appeal_path: 'x',
          artifact_ref: 'artifact-1',
          created_at: new Date(),
        }),
      },
      rights_export_capabilities: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn(async (a: { data: Record<string, unknown> }) => {
          created.push(a.data);
          return { id: 'cap1', expires_at: new Date(Date.now() + 1000) };
        }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (t: typeof db) => unknown) => fn(db)),
    };
    const svc = new RightsCaseExportService(
      prisma as never,
      { collect: jest.fn() } as never,
      { put: jest.fn(), open: jest.fn() } as never,
      { lifetimeMs: () => 60_000 } as never,
    );
    const out = await svc.issue(FIX_ACTOR, 'c1', {
      intent_id: '99999999-9999-4999-8999-999999999999',
      requester_ref: 'subj',
    } as never);
    expect(typeof out.token).toBe('string');
    expect(out).not.toHaveProperty('records');
    expect(out).not.toHaveProperty('bytes');
    expect(created[0].token_digest).toBe(capabilityTokenDigest(out.token));
    expect(created[0]).not.toHaveProperty('token');
    expect(db.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'privacy.rights_export.capability_issued',
    );
  });
});
