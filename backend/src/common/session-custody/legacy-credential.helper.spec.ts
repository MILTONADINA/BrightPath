import {
  buildLegacyInventoryReceipt,
  evaluateColumnDropReadiness,
  evaluateRetirementRehearsal,
  legacyColumnGauge,
  REHEARSAL_STEPS,
  type LegacyColumnFact,
} from './legacy-credential.helper';
import {
  assertReceiptHasNoSecret,
  canonicalJson,
  findSecretShapedFields,
  receiptDigest,
  ReceiptSecretRefusedError,
} from './evidence-receipt-filter.helper';

const RUN = '11111111-2222-4333-8444-555555555555';
const NOW = new Date('2026-11-10T00:00:00Z');
const facts = (
  privs: LegacyColumnFact['privileges'] = [],
): LegacyColumnFact[] => [
  {
    column: 'password_hash',
    present: true,
    nonNullCount: 12,
    privileges: privs,
  },
  {
    column: 'two_factor_secret',
    present: true,
    nonNullCount: 1,
    privileges: [],
  },
];
// Built here so the source holds no hash-shaped literal; the filter reads only
// the shape.
const BCRYPT_SHAPED = ['', '2b', '04', 'Ab3.'.repeat(13) + 'z'].join('$');
const CANARIES = [BCRYPT_SHAPED, 'JBSWY3DPEHPK3PXP', 'canary-plain-secret-34'];

describe('BPA-SESSION-CUSTODY FR-007 redacted inventory', () => {
  it('FR-007: the receipt holds presence, ACL facts and counts only', () => {
    const { receipt } = buildLegacyInventoryReceipt({
      runId: RUN,
      now: NOW,
      tableRlsEnabled: true,
      facts: facts([
        { grantee: 'authenticated', privilege: 'SELECT' },
        { grantee: 'postgres', privilege: 'UPDATE' },
      ]),
      canaries: CANARIES,
    });
    expect(receipt.columns[0]).toEqual({
      column: 'password_hash',
      present: true,
      non_null_count: 12,
      client_role_privileges: ['authenticated:SELECT'],
      other_privileges: ['postgres:UPDATE'],
    });
    expect(receipt.threat).toEqual({
      client_reachable_columns: ['password_hash'],
      rls_bypass_roles: ['service_role', 'postgres'],
      assessment: 'CLIENT_REACHABLE',
    });
    const text = JSON.stringify(receipt);
    for (const c of CANARIES) expect(text).not.toContain(c);
  });

  it('FR-007: absent columns report ABSENT with null counts', () => {
    const { receipt } = buildLegacyInventoryReceipt({
      runId: RUN,
      now: NOW,
      tableRlsEnabled: true,
      facts: [
        {
          column: 'password_hash',
          present: false,
          nonNullCount: 5,
          privileges: [],
        },
        {
          column: 'two_factor_secret',
          present: false,
          nonNullCount: null,
          privileges: [],
        },
      ],
    });
    expect(receipt.threat.assessment).toBe('ABSENT');
    expect(receipt.columns.map((c) => c.non_null_count)).toEqual([null, null]);
    expect(legacyColumnGauge([])).toEqual({
      password_hash: 0,
      two_factor_secret: 0,
    });
    expect(legacyColumnGauge(facts())).toEqual({
      password_hash: 1,
      two_factor_secret: 1,
    });
  });

  it('FR-007: identical facts give an identical digest (idempotent re-run)', () => {
    const a = buildLegacyInventoryReceipt({
      runId: RUN,
      now: NOW,
      tableRlsEnabled: true,
      facts: facts(),
    });
    const b = buildLegacyInventoryReceipt({
      runId: RUN,
      now: NOW,
      tableRlsEnabled: true,
      facts: facts(),
    });
    expect(a.digest).toBe(b.digest);
    expect(canonicalJson({ b: 1, a: [2, { d: 3, c: undefined }] })).toBe(
      '{"a":[2,{"d":3}],"b":1}',
    );
  });
});

describe('BPA-SESSION-CUSTODY US-34.3 receipt secret filter refuses, never redacts', () => {
  it.each([
    ['bcrypt', BCRYPT_SHAPED],
    ['argon2', '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$abc'],
    ['jwt', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig'],
    ['totp', 'JBSWY3DPEHPK3PXPJBSWY3DP'],
    ['hex', 'a'.repeat(40)],
    ['otpauth', 'otpauth://totp/x?secret=abc'],
  ])('US-34.3: a %s-shaped value is refused', (_name, value) => {
    expect(() => assertReceiptHasNoSecret({ note: value })).toThrow(
      ReceiptSecretRefusedError,
    );
  });

  it('US-34.3: a planted canary is refused wherever it appears, including a key', () => {
    expect(
      findSecretShapedFields({ a: ['x', 'canary-plain-secret-34'] }, CANARIES),
    ).toEqual([{ path: '$.a[1]', shape: 'canary' }]);
    expect(
      findSecretShapedFields({ 'canary-plain-secret-34': 1 }, CANARIES),
    ).toHaveLength(1);
  });

  it('US-34.3: the error message names paths, never the value', () => {
    try {
      assertReceiptHasNoSecret({ x: 'canary-plain-secret-34' }, CANARIES);
      throw new Error('not refused');
    } catch (e) {
      expect(e).toBeInstanceOf(ReceiptSecretRefusedError);
      expect((e as Error).message).not.toContain('canary-plain');
    }
  });

  it("US-34.3: only *_digest keys may carry the writer's own sha256 form", () => {
    const d = receiptDigest({ a: 1 });
    expect(() =>
      assertReceiptHasNoSecret({ evidence_digest: d }),
    ).not.toThrow();
    expect(() => assertReceiptHasNoSecret({ note: d })).toThrow(
      ReceiptSecretRefusedError,
    );
    expect(() =>
      assertReceiptHasNoSecret({ evidence_digest: `sha256:${'z'.repeat(64)}` }),
    ).toThrow();
  });

  it('US-34.3: an inventory built over a canary-bearing fact is refused', () => {
    expect(() =>
      buildLegacyInventoryReceipt({
        runId: RUN,
        now: NOW,
        tableRlsEnabled: true,
        facts: facts([
          { grantee: 'canary-plain-secret-34', privilege: 'SELECT' },
        ]),
        canaries: CANARIES,
      }),
    ).toThrow(ReceiptSecretRefusedError);
  });
});

describe('BPA-SESSION-CUSTODY FR-008 quarantine and rehearsed removal', () => {
  const steps = (order: readonly string[]) =>
    order.map((step, i) => ({
      step,
      completed_at: `2026-11-10T00:0${i}:00.000Z`,
      artifact_digest: receiptDigest({ step }),
    }));

  it('FR-008: the full ordered rehearsal passes', () => {
    expect(evaluateRetirementRehearsal(steps(REHEARSAL_STEPS)).ok).toBe(true);
  });

  it('FR-008: restore without re-applied quarantine or contract refresh fails', () => {
    const v = evaluateRetirementRehearsal(
      steps(['inventory', 'backup_verified', 'quarantine_applied', 'restore']),
    );
    expect(v.missing).toEqual([
      'quarantine_reapplied',
      'contracts_regenerated',
    ]);
  });

  it('FR-008: out-of-order and unknown steps fail', () => {
    const v = evaluateRetirementRehearsal(
      steps([
        'backup_verified',
        'inventory',
        'quarantine_applied',
        'restore',
        'quarantine_reapplied',
        'contracts_regenerated',
        'drop_live',
      ]),
    );
    expect(v.outOfOrder).toEqual(['inventory']);
    expect(v.unknown).toEqual(['drop_live']);
    expect(v.ok).toBe(false);
  });

  it('FR-008: a rehearsal record carrying a canary is refused', () => {
    expect(() =>
      evaluateRetirementRehearsal(
        [
          {
            step: 'inventory',
            completed_at: 'canary-plain-secret-34',
            artifact_digest: '',
          },
        ],
        CANARIES,
      ),
    ).toThrow(ReceiptSecretRefusedError);
  });

  it('FR-008: the column drop needs rehearsal, backup, quarantine and one zero-reader release', () => {
    const green = evaluateRetirementRehearsal(steps(REHEARSAL_STEPS));
    expect(
      evaluateColumnDropReadiness({
        rehearsal: green,
        verifiedBackupId: 'backup-2026-11-10',
        quarantineApplied: true,
        releasesWithZeroReaders: 1,
        sourceReaderCount: 0,
      }),
    ).toEqual({ ok: true, blockers: [] });
    expect(
      evaluateColumnDropReadiness({
        rehearsal: evaluateRetirementRehearsal([]),
        verifiedBackupId: null,
        quarantineApplied: false,
        releasesWithZeroReaders: 0,
        sourceReaderCount: 2,
      }).blockers,
    ).toEqual([
      'rehearsal_not_green',
      'no_verified_backup',
      'quarantine_not_applied',
      'no_zero_reader_release',
      'source_readers_present',
    ]);
  });
});
