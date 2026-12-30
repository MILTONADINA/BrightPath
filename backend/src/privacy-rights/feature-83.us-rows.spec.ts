/**
 * Feature 83 row proofs, one `it` per user-story row (US-83.1 .. US-83.11).
 * Each title carries the row label and every requirement/acceptance id of the
 * row. Only DB and IO boundaries are mocked; policy helpers and services are
 * the real units.
 */
import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  SignalDefinition,
  TelemetryInventory,
  telemetryAdmitted,
  validateSignalDefinition,
} from './telemetry-inventory.helper';
import { TelemetrySignalHealthService } from './telemetry-signal-health.service';
import {
  AnalyticsCollectionState,
  AnalyticsEventInventoryEntry,
  eventAllowed,
  lmsAggregateVisible,
  replayQueuedEvents,
} from './analytics-event-policy.helper';
import {
  admitAnalyticsEvent,
  assertAnalyticsCollectionAdmitted,
  replayAnalyticsQueue,
} from './analytics-collection-gate.helper';
import {
  CrashCaptureGate,
  crashCollectionAdmitted,
  redactDiagnostic,
  replayQueuedCrashes,
} from './crash-diagnostic.helper';
import { consentValid, queuedProcessingAdmitted } from './consent-scope.helper';
import {
  anonymizationAllowed,
  differencingDenied,
  suppressSmallCohorts,
} from './disclosure-analysis.helper';
import {
  rightsCaseDedupeKey,
  rightsDeadline,
} from './rights-case-policy.helper';
import { RightsCaseIntakeService } from './rights-case-intake.service';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { RightsCaseExportService } from './rights-case-export.service';
import { ProcessingRestrictionBoundaryService } from './processing-restriction-boundary.service';
import { ProcessingRestrictionService } from './processing-restriction.service';
import { correctionIsAppend, SourceRecord } from './rights-fulfilment.helper';
import { PrivacyActor } from './privacy-rights-scope.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const SUBJECT = '66666666-6666-4666-8666-666666666666';
const OTHER = '77777777-7777-4777-8777-777777777777';
const CASE = '88888888-8888-4888-8888-888888888888';
const INTENT = '99999999-9999-4999-8999-999999999999';
const wide: PrivacyActor = {
  tenantId: TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: true, organizationIds: [] },
};
const school: PrivacyActor = {
  ...wide,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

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
const allKeys = new Set([
  'OPERATIONAL_KEY',
  'ANALYTICS_KEY',
  'CRASH_KEY',
  'REPLAY_KEY',
]);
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
const granted = { consent: 'GRANTED', isMinor: false, deleted: false } as const;
const state = (
  over: Partial<AnalyticsCollectionState> = {},
): AnalyticsCollectionState => ({
  inventories: [inv('ANALYTICS')],
  presentKeys: new Set(['ANALYTICS_KEY']),
  events: [entry],
  subject: granted,
  offline: false,
  providerAvailable: true,
  ...over,
});

describe('feature 83 user-story rows', () => {
  it('BP-BLUEPRINT-0433-R01-AC-001 BP-OPS-SIGNAL-AC-001 BP-OPS-TELEMETRY-001 US-83.1: PII, secret and cardinality mutations are redacted or refused, removal alerts with owner and runbook, operational approval alone leaves crash and replay off', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const svc = new TelemetrySignalHealthService([signal]);
    svc.onModuleInit();
    const em = (over: object) => ({
      signal: signal.name,
      unit: 'ms',
      outcome: 'SUCCESS' as const,
      value: 12,
      labels: { outcome: 'success' },
      fields: { outcome_code: 'ok' },
      ...over,
    });
    // PII + secret mutation: admitted but scrubbed.
    const pii = svc.record(
      em({
        fields: {
          outcome_code: 'x Bearer abcdefghijklmnop a@b.co',
          child_name: 'Ama',
        },
      }),
      NOW,
    );
    expect(pii.ok).toBe(true);
    if (pii.ok) {
      expect(JSON.stringify(pii.emission)).not.toMatch(
        /abcdefghijklmnop|a@b\.co|Ama/,
      );
    }
    // cardinality mutation: id label and unbounded label value refused.
    expect(svc.record(em({ labels: { student_id: 's1' } }), NOW)).toMatchObject(
      { ok: false, code: 'TELEMETRY.LABEL.IDENTIFIER' },
    );
    expect(svc.record(em({ labels: { outcome: 'x9' } }), NOW)).toMatchObject({
      ok: false,
      code: 'TELEMETRY.LABEL.UNBOUNDED',
    });
    // unit is correct: a wrong unit is refused.
    expect(svc.record(em({ unit: 's' }), NOW)).toMatchObject({
      ok: false,
      code: 'TELEMETRY.SIGNAL.UNIT_MISMATCH',
    });
    // reporting while fresh, MISSING with owner + runbook once removed/stale.
    const fresh = svc.snapshot(NOW)[0];
    expect(fresh.health.state).toBe('REPORTING');
    expect(warn).not.toHaveBeenCalled();
    const later = new Date(NOW.getTime() + 601_000);
    const missing = svc.snapshot(later)[0];
    expect(missing.health).toMatchObject({
      state: 'MISSING',
      owner: 'on-call',
      runbook: signal.runbook,
    });
    expect(missing.slo.state).not.toBe('MET');
    // the removal raises one signal_missing alert carrying owner and runbook.
    const alerts = warn.mock.calls
      .map((c) => JSON.parse(String(c[0])))
      .filter((a) => a.metric === 'signal_missing');
    expect(alerts).toEqual([
      {
        metric: 'signal_missing',
        signal: signal.name,
        owner: 'on-call',
        runbook: signal.runbook,
      },
    ]);
    warn.mockRestore();
    // a telemetry outage never reads healthy.
    expect(
      svc.snapshot(NOW, { telemetryAvailable: false })[0].health.state,
    ).toBe('MISSING');
    // retention comes from the inventory entry: removing it is a structural
    // defect that the service refuses at module start and marks INCOMPLETE.
    expect(validateSignalDefinition(signal)).toEqual([]);
    expect(
      validateSignalDefinition({ ...signal, retentionPolicyRef: '' }),
    ).toContainEqual({ kind: 'FIELD_MISSING', field: 'retentionPolicyRef' });
    const noRetention = new TelemetrySignalHealthService([
      { ...signal, retentionPolicyRef: null },
    ]);
    expect(noRetention.snapshot(NOW)[0]).toMatchObject({
      inventory: 'INCOMPLETE',
      missingFields: ['retentionPolicyRef'],
    });
    // operational approval alone: crash and replay stay off, citing themselves.
    const opsOnly = [inv('OPERATIONAL')];
    expect(telemetryAdmitted('OPERATIONAL', opsOnly, allKeys).admitted).toBe(
      true,
    );
    expect(telemetryAdmitted('CRASH', opsOnly, allKeys)).toMatchObject({
      admitted: false,
      missingKind: 'CRASH',
    });
    expect(telemetryAdmitted('REPLAY', opsOnly, allKeys)).toMatchObject({
      admitted: false,
      missingKind: 'REPLAY',
    });
  });

  it('BP-ANALYTICS-EVENT-001 BP-BLUEPRINT-0433-R02-AC-001 BP-BLUEPRINT-0433-R03-AC-001 BP-CRASH-EVENT-001 US-83.2: an approved operational inventory never enables analytics, crash payloads or replay and each denial cites its own missing inventory', () => {
    const opsOnly = [inv('OPERATIONAL')];
    expect(telemetryAdmitted('ANALYTICS', opsOnly, allKeys)).toEqual({
      admitted: false,
      code: 'TELEMETRY.INVENTORY.MISSING',
      missingKind: 'ANALYTICS',
    });
    expect(telemetryAdmitted('CRASH', opsOnly, allKeys)).toMatchObject({
      admitted: false,
      missingKind: 'CRASH',
    });
    expect(telemetryAdmitted('REPLAY', opsOnly, allKeys)).toMatchObject({
      admitted: false,
      missingKind: 'REPLAY',
    });
    // collection decisions follow: analytics event and crash payload refused.
    const ev = { eventName: entry.eventName, fields: { step: 'a' } };
    expect(eventAllowed(ev, state({ inventories: opsOnly }))).toMatchObject({
      allowed: false,
    });
    const diag = redactDiagnostic({ error: new Error('x') });
    expect(
      crashCollectionAdmitted(diag, [], opsOnly, allKeys, false),
    ).toMatchObject({ collect: false, code: 'CRASH.INVENTORY.MISSING' });
    // each kind is independent: removing OPERATIONAL leaves analytics intact.
    expect(eventAllowed(ev, state()).allowed).toBe(true);
    // the other inventories being approved still never admits REPLAY.
    expect(
      telemetryAdmitted(
        'REPLAY',
        [inv('OPERATIONAL'), inv('ANALYTICS'), inv('CRASH')],
        allKeys,
      ).admitted,
    ).toBe(false);
  });

  it('BP-ANALYTICS-EVENT-001 BP-ANALYTICS-EVENT-AC-001 BP-BLUEPRINT-0455-R01-AC-001 BP-BLUEPRINT-0456-R01-AC-001 BP-BLUEPRINT-0668-AC-001 US-83.3: every blocked state emits nothing, replay obeys withdrawal and kill switch, sensitive and LMS data are denied, the route stays disabled', () => {
    const src = {
      inventories: [inv('ANALYTICS')],
      env: { ANALYTICS_KEY: 'k' },
      events: [entry],
    };
    const base = { subject: granted, offline: false, providerAvailable: true };
    const ev = {
      eventName: entry.eventName,
      fields: { step: 'a', email: 'canary@x.io' },
    };
    const ok = admitAnalyticsEvent(ev, base, src);
    expect(ok).toMatchObject({ allowed: true, fields: { step: 'a' } });
    const blocked = [
      { ...base, subject: { ...granted, consent: 'WITHDRAWN' as const } },
      { ...base, subject: { ...granted, isMinor: true } },
      { ...base, subject: { ...granted, deleted: true } },
      { ...base, offline: true },
      { ...base, providerAvailable: false },
    ];
    for (const ctx of blocked) {
      const v = admitAnalyticsEvent(ev, ctx, src);
      expect(v.allowed).toBe(false);
      expect(JSON.stringify(v)).not.toContain('canary@x.io');
    }
    // disabled: no inventory / no key.
    expect(admitAnalyticsEvent(ev, base, { ...src, env: {} }).allowed).toBe(
      false,
    );
    expect(
      admitAnalyticsEvent(ev, base, { ...src, inventories: [] }).allowed,
    ).toBe(false);
    // kill switch on the event.
    expect(
      admitAnalyticsEvent(ev, base, {
        ...src,
        events: [{ ...entry, killSwitchActive: true }],
      }).allowed,
    ).toBe(false);
    // withdrawn replay: queue dropped immediately; healthy replay sends.
    const queue = [
      { event: ev, enqueuedAt: NOW },
      { event: ev, enqueuedAt: NOW },
    ];
    expect(replayAnalyticsQueue(queue, blocked[0], src)).toEqual({
      send: [],
      dropped: 2,
    });
    expect(
      replayQueuedEvents(queue, state({ presentKeys: new Set() })),
    ).toEqual({ send: [], dropped: 2 });
    expect(replayAnalyticsQueue(queue, base, src).send).toHaveLength(2);
    // grade / health / fingerprint / source map canaries denied at collection.
    for (const f of [
      'grade_value',
      'health_note',
      'device_fingerprint',
      'source_map',
    ]) {
      expect(
        admitAnalyticsEvent(
          { eventName: entry.eventName, fields: { step: 'a', [f]: 'v' } },
          base,
          src,
        ),
      ).toEqual({ allowed: false, code: 'ANALYTICS.DATA_CLASS.DENIED' });
    }
    // LMS activity: denied without an exact inventory; the cohort minimum gates
    // an approved one; an installed SDK/route supplies no authority.
    const lmsEvent = {
      eventName: 'lms_lesson_opened',
      fields: { lesson_template: 't' },
    };
    expect(admitAnalyticsEvent(lmsEvent, base, src).allowed).toBe(false);
    const lms: AnalyticsEventInventoryEntry = {
      ...entry,
      eventName: 'lms_lesson_opened',
      category: 'LMS',
      minimumFields: ['lesson_template'],
    };
    expect(
      admitAnalyticsEvent(lmsEvent, base, { ...src, events: [entry, lms] }),
    ).toMatchObject({ allowed: true, fields: { lesson_template: 't' } });
    expect(lmsAggregateVisible(lms, 9)).toBe(false);
    expect(lmsAggregateVisible(lms, 10)).toBe(true);
    // the onboarding route stays disabled with the shipped manifest.
    expect(() => assertAnalyticsCollectionAdmitted({})).toThrow(
      DomainException,
    );
    expect(() => assertAnalyticsCollectionAdmitted({}, ev)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('BP-BLUEPRINT-0455-R02-AC-001 BP-BLUEPRINT-0456-R02-AC-001 BP-CRASH-EVENT-001 BP-CRASH-EVENT-AC-001 US-83.4: crash diagnostics carry only class, stack, route template, release and opaque ids; withdrawal drops queued replay; class canaries are denied; the kill switch works', () => {
    const canaries = ['canary-pw-Zx91', 'canary@example.com', 'Learner Child'];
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
    const keys = new Set(['CRASH_KEY']);
    const crash = [inv('CRASH')];
    expect(crashCollectionAdmitted(d, [], crash, keys, false).collect).toBe(
      true,
    );
    for (const f of [
      'grade_value',
      'health_record',
      'device_fingerprint',
      'source_map',
    ]) {
      expect(crashCollectionAdmitted(d, [f], crash, keys, false).collect).toBe(
        false,
      );
    }
    expect(crashCollectionAdmitted(d, [], crash, keys, true)).toMatchObject({
      collect: false,
      code: 'CRASH.CONSENT.WITHDRAWN',
    });
    expect(replayQueuedCrashes([1, 2, 3], true, () => true)).toEqual({
      send: [],
      dropped: 3,
    });
    expect(replayQueuedCrashes([1, 2, 3], false, () => true).send).toHaveLength(
      3,
    );
    // kill switch: key removed at once kills collection and filters the event.
    let env: Record<string, string | undefined> = { SENTRY_DSN: 'dsn' };
    const gate = new CrashCaptureGate(
      [{ ...inv('CRASH'), provider: 'sentry', killSwitchKey: 'SENTRY_DSN' }],
      () => undefined,
      () => env,
    );
    expect(gate.crashAdmitted()).toBe(true);
    env = {};
    expect(gate.crashAdmitted()).toBe(false);
    expect(gate.filterEvent({ message: 'x' })).toBeNull();
  });

  it('BP-BLUEPRINT-0434-CONSENT-001 BP-BLUEPRINT-0434-CONSENT-AC-001 US-83.5: a grant applies only to its exact purpose, authority and notice; queued processing after a change or withdrawal admits only the original scope and lawful exceptions stay explicit', () => {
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
    expect(consentValid(grant, req, NOW)).toEqual({ valid: true });
    expect(consentValid(grant, { ...req, purpose: 'x' }, NOW).valid).toBe(
      false,
    );
    expect(
      consentValid({ ...grant, authority: 'SELF' as never }, req, NOW).valid,
    ).toBe(false);
    expect(consentValid(null, req, NOW)).toMatchObject({
      valid: false,
      code: 'CONSENT.GRANT.ABSENT',
    });
    const queued = {
      purpose: 'photo.pub',
      fields: ['photo'],
      audience: 'school',
      noticeVersionAtEnqueue: 'n3',
      grantorRefAtEnqueue: 'g1',
      lawfulException: null,
    };
    expect(queuedProcessingAdmitted(grant, queued, NOW)).toEqual({
      run: true,
      basis: 'CONSENT',
    });
    expect(
      queuedProcessingAdmitted({ ...grant, purpose: 'other' }, queued, NOW).run,
    ).toBe(false);
    expect(
      queuedProcessingAdmitted({ ...grant, grantorRef: 'g2' }, queued, NOW).run,
    ).toBe(false);
    const withdrawn = {
      ...grant,
      withdrawnAt: new Date('2026-11-09T00:00:00Z'),
    };
    expect(queuedProcessingAdmitted(withdrawn, queued, NOW)).toEqual({
      run: false,
      code: 'CONSENT.GRANT.WITHDRAWN',
    });
    expect(
      queuedProcessingAdmitted(
        withdrawn,
        {
          ...queued,
          lawfulException: {
            ref: 'legal:1',
            purpose: 'photo.pub',
            authorisedBy: 'dpo',
          },
        },
        NOW,
      ),
    ).toMatchObject({ run: true, basis: 'LAWFUL_EXCEPTION' });
  });

  it('BP-BLUEPRINT-0434-DISCLOSURE-001 BP-BLUEPRINT-0434-DISCLOSURE-AC-001 US-83.6: anonymized needs the reviewed analysis; small cohorts and adjacent-cohort differencing are suppressed or denied while the approved projection succeeds', () => {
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
      anonymizationAllowed({ ...analysis, reviewerRef: 'x' }, r).label,
    ).toBe('RESTRICTED');
    expect(anonymizationAllowed(analysis, { ...r, joins: ['k'] }).label).toBe(
      'RESTRICTED',
    );
    expect(
      anonymizationAllowed(analysis, { ...r, priorOverlappingQueries: 3 })
        .label,
    ).toBe('RESTRICTED');
    const s = suppressSmallCohorts(
      [
        { key: 'a', count: 3 },
        { key: 'b', count: 40 },
        { key: 'c', count: 12 },
      ],
      10,
    );
    expect(s.cells.find((c) => c.key === 'a')?.count).toBeNull();
    expect(s.cells.find((c) => c.key === 'b')?.count).toBe(40);
    expect(s.denominator).toBe(55);
    const prior = new Set(Array.from({ length: 11 }, (_, i) => `l${i}`));
    const adjacent = new Set([...prior].filter((m) => m !== 'l10'));
    expect(differencingDenied([prior], adjacent, 10)).toBe(true);
    expect(differencingDenied([prior], prior, 10)).toBe(false);
  });

  it('BP-PRIVACY-RIGHTS-001 BP-RIGHTS-INTAKE-AC-001 US-83.7: duplicate, impostor, cross-tenant and absent-subject intakes resolve to one case identity with an indistinguishable acknowledgement and a policy-defined clock', async () => {
    const dto = {
      intent_id: INTENT,
      case_type: 'ACCESS' as const,
      intake_channel: 'SCHOOL_OFFICE' as const,
      claimed_subject: 'Ann@School.example',
    };
    const mk = (existing: object[], student: object | null) => {
      const tx = {
        rights_cases: {
          findMany: jest.fn().mockResolvedValue(existing),
          create: jest.fn().mockResolvedValue({ id: 'case-new' }),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        students: { findFirst: jest.fn().mockResolvedValue(student) },
        profiles: { findMany: jest.fn().mockResolvedValue([]) },
        rights_cases: { findFirst: jest.fn().mockResolvedValue(null) },
        $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      return { tx, svc: new RightsCaseIntakeService(prisma as never) };
    };
    const existingSubject = mk([], { id: SUBJECT });
    const absentSubject = mk([], null);
    const a = await existingSubject.svc.open(school, dto);
    const b = await absentSubject.svc.open(school, dto);
    expect(a).toEqual(b);
    expect(a).toEqual({ caseRef: 'case-new', status: 'RECEIVED' });
    // clock origin is policy-defined: intake stores no deadline.
    const data = existingSubject.tx.rights_cases.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('deadline_at');
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      requester_authority: 'UNVERIFIED',
    });
    expect(JSON.stringify(data)).not.toContain('Ann@School.example');
    expect(rightsDeadline(null, NOW, null)).toMatchObject({
      state: 'UNDEFINED',
    });
    expect(
      rightsDeadline(
        { policyVersion: 'p', clockOrigin: 'INTAKE', responseDays: 14 },
        NOW,
        null,
      ),
    ).toMatchObject({ state: 'RUNNING' });
    // duplicate / impostor retyping resolves to the existing open case.
    const key = rightsCaseDedupeKey(TENANT, dto.claimed_subject, 'ACCESS');
    const dup = mk(
      [{ id: 'case-1', dedupe_key: key, status: 'RECEIVED' }],
      null,
    );
    await expect(
      dup.svc.open(school, { ...dto, claimed_subject: ' ann@school.example ' }),
    ).resolves.toEqual({ caseRef: 'case-1', status: 'RECEIVED' });
    expect(dup.tx.rights_cases.create).not.toHaveBeenCalled();
    expect(dup.tx.rights_cases.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
    });
    // cross-tenant / out-of-scope school: same code as an absent subject.
    await expect(
      absentSubject.svc.open(school, {
        ...dto,
        organization_id: '99999999-9999-4999-8999-999999999999',
      }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.SUBJECT.UNRESOLVED' },
    });
  });

  // ------------------------------------------------------------ rights helpers
  const received = {
    id: CASE,
    status: 'RECEIVED',
    case_type: 'ACCESS',
    version: 1,
    organization_id: null,
    subject_ref: SUBJECT,
    decision: null,
  };
  function txMock(caseRow: Record<string, unknown> | null) {
    const tx = {
      rights_cases: {
        findFirst: jest.fn().mockResolvedValue(caseRow),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: CASE }),
      },
      rights_work_items: {
        upsert: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      rights_receipts: { create: jest.fn().mockResolvedValue({}) },
      correction_links: {
        create: jest.fn(async (a: { data: Record<string, unknown> }) => ({
          id: 'l1',
          propagation: a.data.propagation,
        })),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      public_users: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: { findFirst: jest.fn().mockResolvedValue(null) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      privacy_legal_holds: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(
        async (fn: (t: unknown) => unknown): Promise<unknown> => fn(tx),
      ),
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma, tx };
  }
  /** An unrelated guardian is denied with the not-found reason, subject untouched. */
  async function guardianDenied(caseType: string) {
    const { prisma, tx } = txMock({ ...received, case_type: caseType });
    await new RightsCaseDecisionService(prisma as never).verifyIdentity(
      wide,
      CASE,
      {
        expected_version: 1,
        requester_authority: 'UNRELATED',
        subject_ref: SUBJECT,
        authority_evidence_ref: 'ev',
      },
    );
    expect(tx.students.findFirst).not.toHaveBeenCalled();
    expect(tx.rights_cases.updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'DECIDED',
      decision: 'DENIED',
      decision_reason: 'RIGHTS.SUBJECT.UNRESOLVED',
    });
    expect(tx.rights_cases.updateMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
    });
  }
  /** Verified subject under a legal hold: the receipt is copy by copy. */
  async function legalHoldReceipt(caseType: string) {
    const { prisma, tx } = txMock({
      ...received,
      case_type: caseType,
      status: 'FULFILLING',
      decision: 'PARTIAL',
    });
    tx.rights_work_items.findMany.mockResolvedValue([
      { store: 'DATABASE', state: 'DONE', lawful_exception_ref: null },
      { store: 'BACKUP', state: 'EXCEPTED', lawful_exception_ref: 'hold:7' },
    ]);
    const r = await new RightsCaseFulfilmentService(prisma as never).close(
      wide,
      CASE,
      { expected_version: 1, notice: 'n', appeal_path: 'a' },
    );
    expect(r.copies).toEqual([
      { store: 'DATABASE', state: 'DONE', lawful_exception_ref: null },
      { store: 'BACKUP', state: 'EXCEPTED', lawful_exception_ref: 'hold:7' },
    ]);
    expect(tx.rights_receipts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      case_id: CASE,
      copies: r.copies,
      notice: 'n',
      appeal_path: 'a',
    });
  }

  it('BP-BLUEPRINT-0434-R02-AC-001 BP-PRIVACY-RIGHTS-001 BP-RIGHTS-ACCESS-001 BP-RIGHTS-ACCESS-AC-001 US-83.8: an access export redacts third parties, reports partial provider and backup copies, never returns records inline, denies the unrelated guardian and receipts the legal hold copy by copy', async () => {
    await guardianDenied('ACCESS');
    await legalHoldReceipt('ACCESS');
    const records: SourceRecord[] = [
      {
        source: 'students',
        recordId: 'r1',
        fieldOwners: { name: SUBJECT, sibling_name: OTHER, notes: SUBJECT },
        fields: { name: 'Ama', sibling_name: 'Kofi', notes: 'n' },
      },
    ];
    const grantedCase = {
      id: CASE,
      organization_id: SCHOOL,
      case_type: 'ACCESS',
      status: 'FULFILLING',
      decision: 'GRANTED',
      requester_authority: 'SUBJECT',
      requester_ref: null,
      subject_ref: SUBJECT,
      identity_verified_at: new Date('2026-11-01T00:00:00Z'),
    };
    const created: Record<string, unknown>[] = [];
    let stored: Record<string, unknown> | null = null;
    const db = {
      rights_cases: { findFirst: jest.fn().mockResolvedValue(grantedCase) },
      rights_work_items: {
        findMany: jest.fn().mockResolvedValue([
          { store: 'DATABASE', state: 'DONE' },
          { store: 'PROVIDER', state: 'FAILED' },
          { store: 'BACKUP', state: 'EXCEPTED' },
        ]),
      },
      rights_access_exports: {
        findFirst: jest.fn(async () => stored),
        create: jest.fn(async (a: { data: Record<string, unknown> }) => {
          created.push(a.data);
          stored = { id: 'e1', created_at: NOW, ...a.data };
          return stored;
        }),
      },
      rights_export_capabilities: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(async (a: { data: Record<string, unknown> }) => ({
          id: 'cap-1',
          expires_at: a.data.expires_at,
        })),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (t: typeof db) => unknown) => fn(db)),
    };
    const artifacts = { put: jest.fn().mockResolvedValue('artifact-1') };
    const svc = new RightsCaseExportService(
      prisma as never,
      { collect: jest.fn().mockResolvedValue(records) } as never,
      artifacts as never,
      { lifetimeMs: () => 60_000 } as never,
    );
    const m = await svc.prepare(school, CASE, {
      intent_id: INTENT,
      appeal_path: 'Write to the DPO',
      withholdings: [
        { source: 'students', field: 'notes', basis_ref: 'LAW-1' },
      ],
    } as never);
    expect(m.redacted_third_party_fields).toBe(1);
    expect(m).not.toHaveProperty('records');
    expect(m.copies.map((c: { state: string }) => c.state)).toEqual([
      'LEGAL_HOLD',
      'COMPLETE',
      'PARTIAL',
    ]);
    expect(m.appeal_path).toBe('Write to the DPO');
    const doc = JSON.parse(artifacts.put.mock.calls[0][2].toString());
    expect(doc.records[0].fields).toEqual({ name: 'Ama' });
    expect(JSON.stringify(doc)).not.toContain('Kofi');
    expect(created[0].withheld).toEqual([
      { source: 'students', field: 'notes', basis_ref: 'LAW-1' },
    ]);
    expect(db.rights_cases.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
    // stable: a second prepare returns the same export and digest, writes nothing.
    const again = await svc.prepare(school, CASE, {
      intent_id: INTENT,
    } as never);
    expect(again.digest).toBe(m.digest);
    expect(again.export_id).toBe(m.export_id);
    expect(artifacts.put).toHaveBeenCalledTimes(1);
    expect(db.rights_access_exports.create).toHaveBeenCalledTimes(1);
    // securely delivered: a single-use, short-lived capability bound to case and requester.
    const cap = await svc.issue(school, CASE, {
      intent_id: INTENT,
      requester_ref: SUBJECT,
    });
    const capData = db.rights_export_capabilities.create.mock.calls[0][0].data;
    expect(capData).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      case_id: CASE,
      export_id: 'e1',
      requester_ref: SUBJECT,
    });
    expect(capData.expires_at.getTime() - capData.issued_at.getTime()).toBe(
      60_000,
    );
    expect(capData.token_digest).not.toBe(cap.token);
    expect(cap.case_id).toBe(CASE);
    expect(cap.delivery).toBe('MANUAL_THROUGH_SCHOOL');
    expect(cap).not.toHaveProperty('records');
    expect(cap).not.toHaveProperty('digest');
    expect(
      db.rights_export_capabilities.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: TENANT,
        case_id: CASE,
        consumed_at: null,
        revoked_at: null,
      },
      data: { revoked_at: expect.any(Date) },
    });
    expect(
      db.audit_logs.create.mock.calls.map((c) => c[0].data.action),
    ).toContain('privacy.rights_export.capability_issued');
    // a capability for any other requester is refused and nothing is created.
    await expect(
      svc.issue(school, CASE, { intent_id: INTENT, requester_ref: OTHER }),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.EXPORT.CAPABILITY_INVALID' },
    });
    expect(db.rights_export_capabilities.create).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0434-R03-AC-001 BP-BLUEPRINT-0489-R01-AC-001 BP-PRIVACY-RIGHTS-001 BP-RIGHTS-CORRECT-001 BP-RIGHTS-CORRECT-AC-001 US-83.9: a payment and a published-grade correction each append a linked fact with visible propagation failure while generic deletion is refused as a transition', async () => {
    await guardianDenied('CORRECTION');
    await legalHoldReceipt('CORRECTION');
    const base = {
      ...received,
      status: 'DECIDED',
      case_type: 'CORRECTION',
      decision: 'GRANTED',
    };
    const payment = txMock(base);
    const grade = txMock(base);
    const dtoFor = (domain: string, sup: string, next: string) =>
      ({
        intent_id: INTENT,
        fact_domain: domain,
        superseded_fact_ref: sup,
        new_fact_ref: next,
        reason: 'disputed evidence',
        propagation: [{ target: 'provider-x', state: 'FAILED' }],
      }) as never;
    const paid = await new RightsCaseFulfilmentService(
      payment.prisma as never,
    ).appendCorrection(
      wide,
      CASE,
      dtoFor('MONEY', 'payment:1', 'payment-correction:2'),
    );
    await new RightsCaseFulfilmentService(
      grade.prisma as never,
    ).appendCorrection(
      wide,
      CASE,
      dtoFor('ACADEMIC', 'grade:1', 'grade-correction:2'),
    );
    // the propagation failure is visible in the returned link, not only stored.
    expect(paid.propagation).toEqual([
      { target: 'provider-x', state: 'FAILED' },
    ]);
    expect(
      payment.tx.correction_links.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      superseded_fact_ref: 'payment:1',
      new_fact_ref: 'payment-correction:2',
      propagation: [{ target: 'provider-x', state: 'FAILED' }],
    });
    expect(
      grade.tx.correction_links.create.mock.calls[0][0].data,
    ).toMatchObject({
      superseded_fact_ref: 'grade:1',
      new_fact_ref: 'grade-correction:2',
    });
    // no immutable table is touched: only the link and the audit row are written.
    expect(payment.tx.audit_logs.create).toHaveBeenCalledTimes(1);
    // generic deletion / in-place update is never a correction transition.
    expect(correctionIsAppend({ kind: 'DELETE_ALL' })).toMatchObject({
      append: false,
    });
    expect(
      correctionIsAppend({ kind: 'UPDATE_IN_PLACE', domain: 'MONEY' }),
    ).toMatchObject({ append: false });
    const selfLink = txMock(base);
    await expect(
      new RightsCaseFulfilmentService(
        selfLink.prisma as never,
      ).appendCorrection(wide, CASE, dtoFor('ACADEMIC', 'grade:1', 'grade:1')),
    ).rejects.toMatchObject({
      response: { code: 'RIGHTS.CORRECTION.NOT_APPEND' },
    });
    expect(selfLink.tx.correction_links.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0434-R04-AC-001 BP-PRIVACY-RIGHTS-001 BP-RIGHTS-RESTRICT-001 BP-RIGHTS-RESTRICT-AC-001 US-83.10: a restriction stops dependent processing at the boundary with only the named exception, lifting restores only that purpose, and the guardian is denied', async () => {
    await guardianDenied('RESTRICTION');
    await legalHoldReceipt('RESTRICTION');
    const tx = {
      rights_cases: { findFirst: jest.fn() },
      processing_restrictions: {
        create: jest.fn().mockResolvedValue({ id: 'r1' }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'r1', version: 1, lifted_at: null }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'r1' }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const svc = new ProcessingRestrictionService(prisma as never);
    await svc.apply(wide, {
      intent_id: INTENT,
      subject_ref: SUBJECT,
      purpose: 'newsletter',
      data_classes: ['PHOTO', 'PHOTO'],
      exceptions: [
        { kind: 'LEGAL_HOLD', ref: 'hold:1', operation: 'archive.preserve' },
      ],
    } as never);
    expect(
      tx.processing_restrictions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      subject_ref: SUBJECT,
      purpose: 'newsletter',
      data_classes: ['PHOTO'],
      exceptions: [
        { kind: 'LEGAL_HOLD', ref: 'hold:1', operation: 'archive.preserve' },
      ],
    });
    await svc.lift(wide, 'r1', {
      expected_version: 1,
      reason: 'resolved',
    } as never);
    expect(
      tx.processing_restrictions.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { id: 'r1', tenant_id: TENANT, lifted_at: null },
      data: { lift_reason: 'resolved' },
    });
    const row = (liftedAt: Date | null) => [
      {
        id: 'r1',
        purpose: 'newsletter',
        data_classes: ['PHOTO'],
        effective_from: new Date('2026-01-01T00:00:00Z'),
        lifted_at: liftedAt,
        exceptions: [
          { kind: 'LEGAL_HOLD', ref: 'hold:1', operation: 'archive.preserve' },
        ],
      },
    ];
    const findMany = jest.fn();
    const boundary = new ProcessingRestrictionBoundaryService({
      processing_restrictions: { findMany },
    } as never);
    const job = {
      subject_ref: SUBJECT,
      operation: 'newsletter.send',
      purpose: 'newsletter',
      data_classes: ['PHOTO'],
    };
    findMany.mockResolvedValue(row(null));
    await expect(boundary.admitted(TENANT, SUBJECT, job, NOW)).resolves.toEqual(
      { proceed: false, restrictionId: 'r1' },
    );
    await expect(
      boundary.admitted(
        TENANT,
        SUBJECT,
        { ...job, operation: 'archive.preserve' },
        NOW,
      ),
    ).resolves.toEqual({ proceed: true, exceptionRef: 'hold:1' });
    // another purpose is not stopped by this restriction.
    findMany.mockResolvedValue([]);
    await expect(
      boundary.admitted(TENANT, SUBJECT, { ...job, purpose: 'billing' }, NOW),
    ).resolves.toMatchObject({ proceed: true });
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      subject_ref: SUBJECT,
    });
    // lifted before the boundary instant: processing restored.
    findMany.mockResolvedValue(row(new Date('2026-06-01T00:00:00Z')));
    await expect(
      boundary.admitted(TENANT, SUBJECT, job, NOW),
    ).resolves.toMatchObject({ proceed: true });
  });

  it('BP-PRIVACY-RIGHTS-001 BP-RIGHTS-ERASE-AC-001 US-83.11: an erasure plan covers every store, excepts the legal hold with its basis, stays open while a provider copy failed, retries idempotently and closes only when done or excepted', async () => {
    const decide = txMock({
      ...received,
      status: 'IDENTITY_VERIFIED',
      case_type: 'ERASURE',
    });
    await new RightsCaseDecisionService(decide.prisma as never).decide(
      wide,
      CASE,
      {
        expected_version: 1,
        decision: 'PARTIAL',
        reason: 'finance history retained',
        holds: [{ store: 'BACKUP', basis_ref: 'retention:finance:v1' }],
      },
    );
    const items = decide.tx.rights_work_items.upsert.mock.calls.map(
      (c) => c[0].create,
    );
    expect(new Set(items.map((i) => i.store)).size).toBe(9);
    expect(items.find((i) => i.store === 'BACKUP')).toMatchObject({
      state: 'EXCEPTED',
      lawful_exception_ref: 'retention:finance:v1',
    });
    expect(
      items.filter((i) => i.state === 'EXCEPTED').map((i) => i.store),
    ).toEqual(['BACKUP']);
    // failed provider copy: closure refused, no receipt.
    const open = txMock({
      ...received,
      status: 'FULFILLING',
      case_type: 'ERASURE',
    });
    open.tx.rights_work_items.findMany.mockResolvedValue([
      { store: 'DATABASE', state: 'DONE', lawful_exception_ref: null },
      { store: 'BACKUP', state: 'EXCEPTED', lawful_exception_ref: 'hold:1' },
      { store: 'PROVIDER', state: 'FAILED', lawful_exception_ref: null },
    ]);
    const fulfil = new RightsCaseFulfilmentService(open.prisma as never);
    await expect(
      fulfil.close(wide, CASE, {
        expected_version: 1,
        notice: 'n',
        appeal_path: 'a',
      }),
    ).rejects.toMatchObject({
      response: {
        code: 'RIGHTS.CASE.NOT_CLOSABLE',
        details: { open_stores: ['PROVIDER'] },
      },
    });
    expect(open.tx.rights_receipts.create).not.toHaveBeenCalled();
    // retry is idempotent: a replayed attempt id changes nothing.
    open.tx.rights_work_items.findFirst.mockResolvedValue({
      id: 'w',
      state: 'FAILED',
      retries: 1,
      attempt_ids: ['a1'],
    });
    await expect(
      fulfil.recordAttempt(wide, CASE, 'PROVIDER', {
        attempt_id: 'a1',
        outcome: 'DONE',
      }),
    ).resolves.toMatchObject({ state: 'FAILED', changed: false });
    expect(open.tx.rights_work_items.updateMany).not.toHaveBeenCalled();
    // once every item is done or excepted the case closes with a receipt.
    await legalHoldReceipt('ERASURE');
  });
});
