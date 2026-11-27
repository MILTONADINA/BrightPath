import {
  SignalDefinition,
  TelemetryInventory,
  admitEmission,
  evaluateSignalHealth,
  evaluateSlo,
  scrubText,
  telemetryAdmitted,
  validateSignalDefinition,
} from './telemetry-inventory.helper';
import { TELEMETRY_RELEASE_MANIFEST } from './telemetry-release-manifest';

const signal: SignalDefinition = {
  name: 'attendance_commit_latency',
  journey: 'attendance.commit',
  purpose: 'detect slow or failing attendance commits',
  source: 'backend request handler',
  fields: ['outcome_code'],
  derivations: 'p95 over 5 minutes',
  unit: 'ms',
  labels: [{ name: 'outcome', values: ['success', 'failure'] }],
  sampling: 'all requests',
  correlation: 'TENANT_AND_OPERATION_LOG_FIELDS',
  redaction: 'scrubText on string fields',
  access: 'platform operators',
  retentionPolicyRef: 'policy:telemetry-retention:v1',
  residency: 'platform region',
  provider: 'vercel-runtime-logs',
  threshold: 'p95 > 2000 ms for 10 minutes',
  owner: 'on-call',
  runbook: 'docs/ops/runbooks/attendance-commit.md',
  missingAfterSeconds: 600,
};

const operational: TelemetryInventory = {
  kind: 'OPERATIONAL',
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: 'receipt:ops:1',
  purpose: 'operate',
  lawfulBasis: 'legitimate operation',
  approvedFields: ['outcome_code'],
  retentionPolicyRef: 'policy:telemetry-retention:v1',
  provider: 'vercel',
  residency: 'platform region',
  killSwitchKey: 'VERCEL_RUNTIME_LOGS',
  owner: 'on-call',
};

describe('FR-001 signal inventory entry is a release dependency', () => {
  it('accepts a complete definition', () => {
    expect(validateSignalDefinition(signal)).toEqual([]);
  });
  it.each(['owner', 'runbook', 'retentionPolicyRef', 'threshold'] as const)(
    'reports a missing %s',
    (field) => {
      const defects = validateSignalDefinition({ ...signal, [field]: null });
      expect(defects).toContainEqual({ kind: 'FIELD_MISSING', field });
    },
  );
});

describe('FR-002 bounded labels, ids never labels, scrubbed fields', () => {
  it('refuses an id-shaped label in the definition and at emission', () => {
    const def = { ...signal, labels: [{ name: 'student_id', values: ['x'] }] };
    expect(validateSignalDefinition(def)).toContainEqual({
      kind: 'LABEL_IS_IDENTIFIER',
      label: 'student_id',
    });
    const v = admitEmission(
      {
        signal: signal.name,
        unit: 'ms',
        outcome: 'SUCCESS',
        value: 1,
        labels: { tenant_id: 't' },
        fields: {},
      },
      [signal],
    );
    expect(v).toMatchObject({ ok: false, code: 'TELEMETRY.LABEL.IDENTIFIER' });
  });
  it('refuses an undeclared label value instead of truncating it', () => {
    const v = admitEmission(
      {
        signal: signal.name,
        unit: 'ms',
        outcome: 'SUCCESS',
        value: 1,
        labels: { outcome: 'weird' },
        fields: {},
      },
      [signal],
    );
    expect(v).toMatchObject({ ok: false, code: 'TELEMETRY.LABEL.UNBOUNDED' });
  });
  it('scrubs secrets and PII and drops undeclared fields', () => {
    expect(
      scrubText('mail ann@example.com token=abc123 Bearer abcdefghijk'),
    ).not.toMatch(/ann@example|abc123|abcdefghijk/);
    const v = admitEmission(
      {
        signal: signal.name,
        unit: 'ms',
        outcome: 'SUCCESS',
        value: 5,
        labels: { outcome: 'success' },
        fields: { outcome_code: 'ok ann@example.com', request_body: 'secret' },
      },
      [signal],
    );
    expect(v.ok).toBe(true);
    if (v.ok) {
      expect(v.emission.fields).toEqual({ outcome_code: 'ok [REDACTED_PII]' });
    }
  });
});

describe('FR-003 / US-83.1 exact-artifact semantic test with mutations', () => {
  const now = new Date('2026-11-10T12:00:00Z');
  it('keeps unit and outcome for the approved emission', () => {
    const v = admitEmission(
      {
        signal: signal.name,
        unit: 'ms',
        outcome: 'FAILURE',
        value: 2500,
        labels: { outcome: 'failure' },
        fields: {},
      },
      [signal],
    );
    expect(v).toMatchObject({
      ok: true,
      emission: { unit: 'ms', outcome: 'FAILURE' },
    });
  });
  it('rejects a unit mutation', () => {
    const v = admitEmission(
      {
        signal: signal.name,
        unit: 's',
        outcome: 'SUCCESS',
        value: 1,
        labels: {},
        fields: {},
      },
      [signal],
    );
    expect(v).toMatchObject({
      ok: false,
      code: 'TELEMETRY.SIGNAL.UNIT_MISMATCH',
    });
  });
  it('raises a missing-signal alert with owner and runbook when removed', () => {
    const h = evaluateSignalHealth(signal, null, now);
    expect(h).toEqual({
      state: 'MISSING',
      owner: 'on-call',
      runbook: signal.runbook,
      lastSeenAt: null,
    });
  });
  it('treats a stale signal as missing and never as a healthy SLO', () => {
    const stale = evaluateSignalHealth(
      signal,
      new Date(now.getTime() - 601_000),
      now,
    );
    expect(stale.state).toBe('MISSING');
    expect(evaluateSlo(stale, 0, 0, 0.99)).toEqual({
      state: 'UNKNOWN',
      reason: 'SIGNAL_MISSING',
    });
    const live = evaluateSignalHealth(signal, now, now);
    expect(evaluateSlo(live, 0, 0, 0.99)).toEqual({
      state: 'UNKNOWN',
      reason: 'NO_MEASUREMENTS',
    });
    expect(evaluateSlo(live, 99, 100, 0.99)).toMatchObject({ state: 'MET' });
  });
  it('carries the inventory retention reference', () => {
    expect(signal.retentionPolicyRef).toBe(operational.retentionPolicyRef);
  });
});

describe('US-83.2 / US-83.1 approvals are separate and non-transferable', () => {
  const keys = new Set(['VERCEL_RUNTIME_LOGS', 'SENTRY_DSN', 'POSTHOG_KEY']);
  it.each(['ANALYTICS', 'CRASH', 'REPLAY'] as const)(
    'operational approval alone leaves %s off and cites its own missing inventory',
    (kind) => {
      expect(telemetryAdmitted(kind, [operational], keys)).toEqual({
        admitted: false,
        code: 'TELEMETRY.INVENTORY.MISSING',
        missingKind: kind,
      });
    },
  );
  it('admits the operational kind and honours its kill switch', () => {
    expect(telemetryAdmitted('OPERATIONAL', [operational], keys).admitted).toBe(
      true,
    );
    expect(
      telemetryAdmitted('OPERATIONAL', [operational], new Set()),
    ).toMatchObject({
      admitted: false,
      code: 'TELEMETRY.INVENTORY.KILLED',
    });
  });
  it('an APPROVED row without a receipt is not an approval', () => {
    const noReceipt = { ...operational, approvalReceiptRef: null };
    expect(telemetryAdmitted('OPERATIONAL', [noReceipt], keys).admitted).toBe(
      false,
    );
  });
  it('the release manifest approves no inventory without an owner receipt', () => {
    for (const inv of TELEMETRY_RELEASE_MANIFEST) {
      expect(inv.status === 'APPROVED').toBe(inv.approvalReceiptRef !== null);
    }
    for (const kind of ['ANALYTICS', 'CRASH', 'REPLAY'] as const) {
      expect(
        telemetryAdmitted(kind, TELEMETRY_RELEASE_MANIFEST, keys).admitted,
      ).toBe(false);
    }
  });
});
