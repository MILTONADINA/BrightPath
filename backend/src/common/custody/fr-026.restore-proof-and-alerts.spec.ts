/**
 * Feature 26 FR-026 (BP-OPS-READINESS-001).
 * BP-BLUEPRINT-0075-R01-AC-001 (restore proof), BP-BLUEPRINT-0027-R01-AC-001
 * (queue delay / provider outage / restore corruption alerts) and
 * BP-BLUEPRINT-0158-R01-AC-001 (target-path headers through Vercel).
 */
import {
  AlertRouting,
  CURRENT_HEADER_VERIFICATION_RECEIPT,
  HeaderObservation,
  HeaderVerificationReceipt,
  OPS_ALERT_KINDS,
  TARGET_PATH_CLASSES,
  buildOpsAlert,
  evaluateHeaderVerification,
  providerOutageAlert,
  queueDelayAlert,
  restoreCorruptionAlert,
} from './ops-alert.policy';
import {
  RestoreDrillReceipt,
  evaluateRestoreProof,
  restoreReleaseReceipt,
} from './restore-proof.policy';

const ARTIFACT = `sha256:${'a'.repeat(64)}`;
const d = (c: string) => `sha256:${c.repeat(64)}`;
const BACKUP = 'backup-2026-11-12';

const passingDrill = (): RestoreDrillReceipt => ({
  drillId: 'drill-1',
  artifactDigest: ARTIFACT,
  requestedBackupId: BACKUP,
  restoredBackupId: BACKUP,
  providerJobSucceeded: true,
  reads: [
    {
      catalogueOperationId: 'students.list',
      authorizedPrincipal: true,
      bypassCredential: false,
      succeeded: true,
    },
  ],
  writes: [
    {
      catalogueOperationId: 'attendance.mark',
      authorizedPrincipal: true,
      bypassCredential: false,
      succeeded: true,
    },
  ],
  counts: [
    { countName: 'fixture.students', expected: 8, observed: 8, bound: 100 },
  ],
  digests: {
    schema: { expected: d('1'), observed: d('1') },
    openapi: { expected: d('2'), observed: d('2') },
    typescriptProjection: { expected: d('3'), observed: d('3') },
    dartProjection: { expected: d('4'), observed: d('4') },
  },
});
const expected = { artifactDigest: ARTIFACT, backupId: BACKUP };

describe('FR-026 BP-BLUEPRINT-0075-R01-AC-001 restore is proved by application recovery', () => {
  it('passes only when every application check and comparison succeeds', () => {
    const proof = evaluateRestoreProof(passingDrill(), expected);
    expect(proof).toMatchObject({ passed: true, defects: [] });
    expect(restoreReleaseReceipt(proof)).toEqual({
      kind: 'RESTORE',
      artifactDigest: ARTIFACT,
      verified: true,
    });
  });

  it('provider job success alone fails', () => {
    const proof = evaluateRestoreProof(
      {
        ...passingDrill(),
        reads: [],
        writes: [],
        counts: [],
        restoredBackupId: null,
      },
      expected,
    );
    expect(proof.passed).toBe(false);
    expect(proof.defects).toEqual(
      expect.arrayContaining([
        'BACKUP_ID_UNKNOWN',
        'NO_APPLICATION_READ',
        'NO_APPLICATION_WRITE',
        'NO_BOUNDED_COUNT',
      ]),
    );
    expect(restoreReleaseReceipt(proof).verified).toBe(false);
  });

  it.each<[string, (r: RestoreDrillReceipt) => RestoreDrillReceipt, string]>([
    [
      'another backup restored',
      (r) => ({ ...r, restoredBackupId: 'backup-older' }),
      'BACKUP_ID_MISMATCH',
    ],
    [
      'another artifact',
      (r) => ({ ...r, artifactDigest: d('b') }),
      'ARTIFACT_MISMATCH',
    ],
    [
      'a read failed',
      (r) => ({ ...r, reads: [{ ...r.reads[0], succeeded: false }] }),
      'PROBE_FAILED',
    ],
    [
      'an unauthorized write',
      (r) => ({
        ...r,
        writes: [{ ...r.writes[0], authorizedPrincipal: false }],
      }),
      'UNAUTHORIZED_PROBE',
    ],
    [
      'a service-role bypass read',
      (r) => ({ ...r, reads: [{ ...r.reads[0], bypassCredential: true }] }),
      'BYPASS_PROBE',
    ],
    [
      'a count mismatch',
      (r) => ({ ...r, counts: [{ ...r.counts[0], observed: 7 }] }),
      'COUNT_MISMATCH',
    ],
    [
      'an unbounded count',
      (r) => ({ ...r, counts: [{ ...r.counts[0], bound: 0 }] }),
      'COUNT_UNBOUNDED',
    ],
    [
      'a schema drift',
      (r) => ({
        ...r,
        digests: {
          ...r.digests,
          schema: { expected: d('1'), observed: d('9') },
        },
      }),
      'SCHEMA_DIGEST_MISMATCH',
    ],
    [
      'an OpenAPI drift',
      (r) => ({
        ...r,
        digests: {
          ...r.digests,
          openapi: { expected: d('2'), observed: null },
        },
      }),
      'OPENAPI_DIGEST_MISMATCH',
    ],
    [
      'a TypeScript projection drift',
      (r) => ({
        ...r,
        digests: {
          ...r.digests,
          typescriptProjection: { expected: d('3'), observed: d('8') },
        },
      }),
      'TYPESCRIPT_PROJECTION_DIGEST_MISMATCH',
    ],
    [
      'a Dart projection drift',
      (r) => ({
        ...r,
        digests: {
          ...r.digests,
          dartProjection: { expected: d('4'), observed: d('7') },
        },
      }),
      'DART_PROJECTION_DIGEST_MISMATCH',
    ],
  ])('fails on %s', (_label, mutate, defect) => {
    const proof = evaluateRestoreProof(mutate(passingDrill()), expected);
    expect(proof.passed).toBe(false);
    expect(proof.defects).toContain(defect);
  });
});

describe('FR-026 BP-BLUEPRINT-0027-R01-AC-001 bounded redacted alerts', () => {
  const routing = Object.fromEntries(
    OPS_ALERT_KINDS.map((k) => [k, 'on-call-platform']),
  ) as AlertRouting;

  it('queue delay past the profile threshold alerts with bounded fields', () => {
    expect(queueDelayAlert('outbox', 30, 60, routing)).toBeNull();
    const a = queueDelayAlert('outbox', 120, 60, routing);
    expect(a).toMatchObject({
      kind: 'QUEUE_DELAY',
      owner: 'on-call-platform',
      fields: { queueName: 'outbox', delaySeconds: 120, thresholdSeconds: 60 },
      droppedFieldCount: 0,
    });
  });

  it('a provider outage alerts with closed classes only', () => {
    const a = providerOutageAlert('SMS', 'TIMEOUT', 5, 3, routing);
    expect(a?.fields).toEqual({
      providerClass: 'SMS',
      errorClass: 'TIMEOUT',
      consecutiveFailures: 5,
      thresholdFailures: 3,
    });
  });

  it('restore corruption alerts; a passing restore does not', () => {
    const bad = evaluateRestoreProof(
      {
        ...passingDrill(),
        counts: [{ countName: 'c', expected: 8, observed: 3, bound: 100 }],
      },
      expected,
    );
    expect(restoreCorruptionAlert(bad, routing)?.fields).toEqual({
      defectClass: 'COUNT_MISMATCH',
      defectCount: 1,
    });
    expect(
      restoreCorruptionAlert(
        evaluateRestoreProof(passingDrill(), expected),
        routing,
      ),
    ).toBeNull();
  });

  it('seeded identifiers, contact data and tokens never survive', () => {
    const a = buildOpsAlert(
      'QUEUE_DELAY',
      {
        queueName: 'someone@example.com',
        delaySeconds: 10,
        thresholdSeconds: 5,
        tenantId: 'tenant-a',
        phone: '+254700000000',
        ip: '10.0.0.1',
        token: ['eyJhbGci', 'OiJIUzI1', 'NiJ9.x.y'].join(''),
      },
      routing,
    );
    expect(a.fields).toEqual({ delaySeconds: 10, thresholdSeconds: 5 });
    expect(a.droppedFieldCount).toBe(5);
    expect(JSON.stringify(a)).not.toMatch(
      /example\.com|tenant-a|\+254|10\.0\.0\.1|eyJ/,
    );
  });

  it('a threshold must come from the profile; there is no default', () => {
    expect(() => queueDelayAlert('outbox', 10, 0, routing)).toThrow(
      /release profile/,
    );
  });

  it('an unrouted alert still fires but has no owner', () => {
    expect(queueDelayAlert('outbox', 10, 5, {})?.owner).toBeNull();
  });
});

const goodHeaders = (cls: string): Record<string, string> => ({
  'cache-control':
    cls === 'STATIC'
      ? 'public, max-age=31536000, immutable'
      : 'private, no-store',
  'content-security-policy': "default-src 'self'",
  'strict-transport-security': 'max-age=63072000',
});
const goodReceipt = (): HeaderVerificationReceipt => ({
  artifactDigest: ARTIFACT,
  observedVia: 'VERCEL_EDGE',
  observations: TARGET_PATH_CLASSES.map((pathClass): HeaderObservation => ({
    pathClass,
    headers: goodHeaders(pathClass),
  })),
});
const expectations = {
  allowedCorsOrigin: null,
  hstsIncludeSubdomainsEvidenced: false,
};
const withHeaders = (
  cls: string,
  mutate: (h: Record<string, string>) => void,
): HeaderVerificationReceipt => {
  const r = goodReceipt();
  return {
    ...r,
    observations: r.observations.map((o) => {
      if (o.pathClass !== cls) return o;
      const headers = { ...o.headers };
      mutate(headers);
      return { ...o, headers };
    }),
  };
};

describe('FR-026 BP-BLUEPRINT-0158-R01-AC-001 headers verified on target paths through Vercel', () => {
  it('the current receipt is absent (hosting deferred) and not proved', () => {
    expect(CURRENT_HEADER_VERIFICATION_RECEIPT).toBeNull();
    expect(
      evaluateHeaderVerification(
        CURRENT_HEADER_VERIFICATION_RECEIPT,
        ARTIFACT,
        expectations,
      ),
    ).toEqual({
      proved: false,
      defects: ['RECEIPT_ABSENT'],
    });
  });

  it('a complete edge observation for the exact artifact proves the headers', () => {
    expect(
      evaluateHeaderVerification(goodReceipt(), ARTIFACT, expectations),
    ).toEqual({ proved: true, defects: [] });
  });

  it('a local or direct-origin observation does not prove the target paths', () => {
    const r = evaluateHeaderVerification(
      { ...goodReceipt(), observedVia: 'LOCAL' },
      ARTIFACT,
      expectations,
    );
    expect(r.defects).toContain('NOT_OBSERVED_THROUGH_VERCEL');
  });

  it.each<[string, HeaderVerificationReceipt, string]>([
    [
      'no-store removed on authenticated JSON',
      withHeaders('AUTHENTICATED_JSON', (h) => {
        h['cache-control'] = 'private';
      }),
      'NO_STORE_MISSING:AUTHENTICATED_JSON',
    ],
    [
      'no-store removed on a download',
      withHeaders('DOWNLOAD', (h) => {
        delete h['cache-control'];
      }),
      'NO_STORE_MISSING:DOWNLOAD',
    ],
    [
      'CSP removed on an error',
      withHeaders('ERROR', (h) => {
        delete h['content-security-policy'];
      }),
      'CSP_MISSING:ERROR',
    ],
    [
      'CORS wildcard on a redirect',
      withHeaders('REDIRECT', (h) => {
        h['access-control-allow-origin'] = '*';
      }),
      'CORS_MISMATCH:REDIRECT',
    ],
    [
      'HSTS removed on static',
      withHeaders('STATIC', (h) => {
        delete h['strict-transport-security'];
      }),
      'HSTS_MISSING:STATIC',
    ],
    [
      'an unsupported HSTS subdomain assumption',
      withHeaders('AUTHENTICATED_JSON', (h) => {
        h['strict-transport-security'] = 'max-age=63072000; includeSubDomains';
      }),
      'HSTS_SUBDOMAIN_UNSUPPORTED:AUTHENTICATED_JSON',
    ],
  ])('fails when %s', (_label, receipt, defect) => {
    const r = evaluateHeaderVerification(receipt, ARTIFACT, expectations);
    expect(r.proved).toBe(false);
    expect(r.defects).toContain(defect);
  });

  it('an evidenced HSTS subdomain assumption that is removed fails', () => {
    const r = evaluateHeaderVerification(goodReceipt(), ARTIFACT, {
      ...expectations,
      hstsIncludeSubdomainsEvidenced: true,
    });
    expect(r.defects).toContain('HSTS_SUBDOMAIN_MISSING:AUTHENTICATED_JSON');
  });

  it('a removed expected CORS origin fails', () => {
    const r = evaluateHeaderVerification(goodReceipt(), ARTIFACT, {
      ...expectations,
      allowedCorsOrigin: 'https://portal.example',
    });
    expect(r.defects).toContain('CORS_MISMATCH:AUTHENTICATED_JSON');
  });

  it('an unobserved path class and another artifact fail', () => {
    const r = goodReceipt();
    const res = evaluateHeaderVerification(
      {
        ...r,
        artifactDigest: d('c'),
        observations: r.observations.filter((o) => o.pathClass !== 'DOWNLOAD'),
      },
      ARTIFACT,
      expectations,
    );
    expect(res.defects).toEqual(
      expect.arrayContaining([
        'ARTIFACT_MISMATCH',
        'PATH_CLASS_UNOBSERVED:DOWNLOAD',
      ]),
    );
  });
});
