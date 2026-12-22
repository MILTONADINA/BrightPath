import { mkdtempSync } from '../../test/temp-root';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  canonicalJson,
  resolveStagingReleaseAdmission,
  EMPTY_RELEASE_ADMISSION,
} from './staging-boot-policy.loader';
import {
  assertRequirementAdmitted,
  IDENTITY_REQUIREMENT_IDS,
  isRequirementAdmitted,
  SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  type IdentityRequirementId,
} from '../identity/identity-requirement-gate';
import { financeCollectionReleaseDecision } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import { financeAdjustmentsOperations } from '../finance-adjustments/finance-adjustments.catalogue';
import {
  financeAdjustmentsProfileAdmission,
  isFinanceAdjustmentsRowAdmitted,
} from '../finance-adjustments/finance-adjustments-profile-admission';

const requirement = 'BP-INVITATION-ISSUE-001';
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'bp-boot-policy-'));
  const keys = generateKeyPairSync('ed25519');
  const policy = {
    schema: 'bp.boot-policy.staging.v1',
    environment_id: 'local-test',
    keys: [
      {
        kid: 'root',
        alg: 'Ed25519',
        public_key_spki_b64: keys.publicKey
          .export({ type: 'spki', format: 'der' })
          .toString('base64'),
      },
    ],
  };
  const payload = {
    schema: 'bp.profile-manifest.v1',
    profile_id: 'local-profile',
    environment_id: 'local-test',
    admitted_requirements: [requirement, 'unknown-requirement'],
    cells: { [requirement]: { '005': 'APPLIES' } },
    not_after: new Date(Date.now() + 86_400_000).toISOString(),
  };
  const manifest = { payload, kid: 'root', signature_b64: '' };
  const policyFile = join(dir, 'policy.json');
  const manifestFile = join(dir, 'manifest.json');
  const env = {
    NODE_ENV: 'development',
    RELEASE_BOOT_POLICY_FILE: policyFile,
    RELEASE_BOOT_POLICY_SHA256: '',
    RELEASE_PROFILE_MANIFEST_FILE: manifestFile,
    RELEASE_ENVIRONMENT_ID: 'local-test',
  };
  function write(resign = true) {
    const bytes = JSON.stringify(policy);
    writeFileSync(policyFile, bytes);
    env.RELEASE_BOOT_POLICY_SHA256 = createHash('sha256')
      .update(bytes)
      .digest('hex');
    if (resign)
      manifest.signature_b64 = sign(
        null,
        Buffer.from(canonicalJson(payload)),
        keys.privateKey,
      ).toString('base64');
    writeFileSync(manifestFile, JSON.stringify(manifest));
  }
  write();
  return {
    dir,
    env,
    policy,
    payload,
    manifest,
    write,
    cleanup() {
      unlinkSync(policyFile);
      unlinkSync(manifestFile);
      rmdirSync(dir);
    },
  };
}

describe('INV-AUTHZ-045 staging boot verifier', () => {
  test('INV-AUTHZ-045 canonicalisation sorts recursively, preserves arrays and escapes strings', () => {
    expect(canonicalJson({ z: [3, { b: true, a: null }], a: 'line\n"' })).toBe(
      '{"a":"line\\n\\"","z":[3,{"a":null,"b":true}]}',
    );
    expect(canonicalJson({ b: 2, a: 1 })).toBe(canonicalJson({ a: 1, b: 2 }));
  });
  test.each([
    { NODE_ENV: 'production' },
    {},
    { NODE_ENV: 'staging' },
    { NODE_ENV: 'test', VERCEL: '1' },
    { NODE_ENV: 'development', VERCEL_ENV: 'preview' },
  ])(
    'INV-AUTHZ-045 restricted runtime refuses every configured file/hash variable: %j',
    (runtime) => {
      expect(resolveStagingReleaseAdmission(runtime)).toBe(
        EMPTY_RELEASE_ADMISSION,
      );
      for (const name of [
        'RELEASE_BOOT_POLICY_FILE',
        'RELEASE_BOOT_POLICY_SHA256',
        'RELEASE_PROFILE_MANIFEST_FILE',
      ]) {
        for (const value of ['', 'configured'])
          expect(() =>
            resolveStagingReleaseAdmission({ ...runtime, [name]: value }),
          ).toThrow('Staging release authority refused in restricted runtime');
      }
    },
  );
  test.each(['development', 'test'])(
    'INV-AUTHZ-045 %s defaults empty and valid signature admits exactly known listed rows',
    (NODE_ENV) => {
      expect(resolveStagingReleaseAdmission({ NODE_ENV })).toBe(
        EMPTY_RELEASE_ADMISSION,
      );
      const f = fixture();
      try {
        const result = resolveStagingReleaseAdmission({ ...f.env, NODE_ENV });
        expect([...result.admitted]).toEqual([requirement]);
        expect(result.cellOverrides).toEqual({
          [requirement]: { '005': 'APPLIES' },
        });
        expect(() =>
          assertRequirementAdmitted(
            requirement,
            result.admitted,
            result.cellOverrides,
          ),
        ).not.toThrow();
        // BP-INVITATION-ISSUE-001 005 is APPLIES in the register since the owner
        // receipt OWNER-CELLS-FIRST-SCHOOL-20261218, so its staged override is
        // redundant there; a staged override still decides a PENDING cell.
        expect(() =>
          assertRequirementAdmitted(requirement, result.admitted),
        ).not.toThrow();
        const accept = new Set(['BP-INVITATION-ACCEPT-001'] as const);
        expect(() =>
          assertRequirementAdmitted('BP-INVITATION-ACCEPT-001', accept),
        ).toThrow();
        expect(() =>
          assertRequirementAdmitted('BP-INVITATION-ACCEPT-001', accept, {
            'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' },
          }),
        ).not.toThrow();
        expect(
          isRequirementAdmitted('BP-INVITATION-ACCEPT-001', result.admitted, {
            'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' },
          }),
        ).toBe(false);
        for (const id of IDENTITY_REQUIREMENT_IDS)
          expect(() => assertRequirementAdmitted(id)).toThrow();
        expect(SIGNED_PROFILE_ADMITTED_REQUIREMENTS.size).toBe(0);
      } finally {
        f.cleanup();
      }
    },
  );
  const invalid: [string, (f: ReturnType<typeof fixture>) => void][] = [
    [
      'wrong hash',
      (f) => {
        f.env.RELEASE_BOOT_POLICY_SHA256 = createHash('sha256')
          .update('wrong')
          .digest('hex');
      },
    ],
    [
      'unknown kid',
      (f) => {
        f.manifest.kid = 'untrusted';
        f.write(false);
      },
    ],
    [
      'tampered payload byte',
      (f) => {
        f.payload.profile_id += 'x';
        f.write(false);
      },
    ],
    [
      'signature from another key',
      (f) => {
        f.manifest.signature_b64 = sign(
          null,
          Buffer.from(canonicalJson(f.payload)),
          generateKeyPairSync('ed25519').privateKey,
        ).toString('base64');
        f.write(false);
      },
    ],
    [
      'manifest environment mismatch',
      (f) => {
        f.payload.environment_id = 'other';
        f.write();
      },
    ],
    [
      'expired manifest',
      (f) => {
        f.payload.not_after = new Date(Date.now() - 1000).toISOString();
        f.write();
      },
    ],
    [
      'unparseable expiry',
      (f) => {
        f.payload.not_after = 'never';
        f.write();
      },
    ],
    [
      'comma-joined key masquerading as the required fields',
      (f) => {
        const forged = {
          'admitted_requirements,cells,environment_id,not_after,profile_id,schema':
            'x',
        };
        Object.assign(f.manifest, { payload: forged });
        writeFileSync(
          f.env.RELEASE_PROFILE_MANIFEST_FILE,
          JSON.stringify(f.manifest),
        );
      },
    ],
    [
      'runtime environment mismatch',
      (f) => {
        f.env.RELEASE_ENVIRONMENT_ID = 'other';
      },
    ],
    [
      'missing runtime identity',
      (f) => {
        f.env.RELEASE_ENVIRONMENT_ID = '';
      },
    ],
    [
      'relative policy path',
      (f) => {
        f.env.RELEASE_BOOT_POLICY_FILE = 'policy.json';
      },
    ],
    [
      'relative manifest path',
      (f) => {
        f.env.RELEASE_PROFILE_MANIFEST_FILE = 'manifest.json';
      },
    ],
    [
      'partial configuration',
      (f) => {
        f.env.RELEASE_PROFILE_MANIFEST_FILE = '';
      },
    ],
    [
      'malformed policy JSON',
      (f) => {
        writeFileSync(f.env.RELEASE_BOOT_POLICY_FILE, '{');
        f.env.RELEASE_BOOT_POLICY_SHA256 = createHash('sha256')
          .update('{')
          .digest('hex');
      },
    ],
    [
      'malformed manifest JSON',
      (f) => {
        writeFileSync(f.env.RELEASE_PROFILE_MANIFEST_FILE, '{');
      },
    ],
    [
      'wrong algorithm',
      (f) => {
        f.policy.keys[0].alg = 'RSA';
        f.write();
      },
    ],
    [
      'duplicate kid',
      (f) => {
        f.policy.keys.push(f.policy.keys[0]);
        f.write();
      },
    ],
    [
      'unknown criterion',
      (f) => {
        Object.assign(f.payload.cells[requirement], { '999': 'APPLIES' });
        f.write();
      },
    ],
    [
      'invalid applicability',
      (f) => {
        f.payload.cells[requirement]['005'] = 'UNKNOWN';
        f.write();
      },
    ],
    [
      'unknown schema',
      (f) => {
        f.payload.schema = 'other';
        f.write();
      },
    ],
  ];
  test.each(invalid)(
    'INV-AUTHZ-045 rejects %s without disclosing configuration',
    (_name, change) => {
      const f = fixture();
      try {
        change(f);
        expect(() => resolveStagingReleaseAdmission(f.env)).toThrow(
          'Invalid staging release authority configuration',
        );
      } finally {
        f.cleanup();
      }
    },
  );
  test('INV-AUTHZ-045 ignores overrides for non-admitted rows and retains signed PENDING', () => {
    const f = fixture();
    try {
      Object.assign(f.payload.cells, {
        'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' },
      });
      f.payload.cells[requirement]['005'] = 'PENDING';
      f.write();
      const result = resolveStagingReleaseAdmission(f.env);
      expect(Object.keys(result.cellOverrides)).toEqual([requirement]);
      expect(() =>
        assertRequirementAdmitted(
          requirement,
          result.admitted,
          result.cellOverrides,
        ),
      ).toThrow();
    } finally {
      f.cleanup();
    }
  });
  test('E9 / INV-AUTHZ-045 a signed staging manifest admits a list-A finance row and maps its cells', () => {
    const f = fixture();
    try {
      f.payload.admitted_requirements = ['BP-FEE-ITEM-001'];
      Object.assign(f.payload.cells, {
        'BP-FEE-ITEM-001': { '005': 'APPLIES' },
      });
      f.write();
      const result = resolveStagingReleaseAdmission(f.env);
      expect([...result.admitted]).toEqual([]);
      expect(result.cellOverrides).toEqual({});
      expect([...result.finance.admitted]).toEqual(['BP-FEE-ITEM-001']);
      expect(result.finance.cellOverrides).toEqual({
        'BP-FEE-ITEM-001': { BP_GLOBAL_AC_005: 'APPLIES' },
      });
      expect(
        financeCollectionReleaseDecision('BP-FEE-ITEM-001', result.finance),
      ).toEqual({
        activatable: true,
        refusal: null,
        pendingCells: [],
      });
    } finally {
      f.cleanup();
    }
  });

  test('E9 / INV-AUTHZ-045 a non-list-A or unregistered id in the manifest admits nothing', () => {
    const f = fixture();
    try {
      f.payload.admitted_requirements = [
        // A feature-19 register row the owner has not placed in list A.
        'BP-PAYMENT-REFUND-001',
        // A list-A row with no applicability register.
        'BP-STATEMENT-VIEW-001',
        'BP-NOT-A-ROW-001',
      ];
      Object.assign(f.payload.cells, {
        'BP-PAYMENT-REFUND-001': { '005': 'APPLIES' },
      });
      f.write();
      const result = resolveStagingReleaseAdmission(f.env);
      expect(result.finance.admitted.size).toBe(0);
      expect(result.finance.cellOverrides).toEqual({});
      expect(
        financeCollectionReleaseDecision(
          'BP-PAYMENT-REFUND-001',
          result.finance,
        ).refusal,
      ).toBe('PENDING_CELL');
    } finally {
      f.cleanup();
    }
  });

  test('E9 / INV-AUTHZ-045 a signed staging manifest admits a feature-18 list-A row', () => {
    const f = fixture();
    try {
      f.payload.admitted_requirements = ['BP-FIN-VIEW-001', 'BP-NOT-A-ROW-001'];
      Object.assign(f.payload.cells, {
        'BP-FIN-VIEW-001': { '005': 'APPLIES' },
      });
      f.write();
      const result = resolveStagingReleaseAdmission(f.env);
      expect([...result.finance.admitted]).toEqual(['BP-FIN-VIEW-001']);
      expect(result.finance.cellOverrides).toEqual({
        'BP-FIN-VIEW-001': { BP_GLOBAL_AC_005: 'APPLIES' },
      });
      // Feature 18 projects the same loader output into its own vocabulary and
      // flips only that row's catalogue entry to ENABLED.
      const admission = financeAdjustmentsProfileAdmission(result.finance);
      expect(
        isFinanceAdjustmentsRowAdmitted('BP-FIN-VIEW-001', admission),
      ).toBe(true);
      const view = financeAdjustmentsOperations(admission).find(
        (operation) => operation.id === 'finance.report.view',
      );
      expect(view).toMatchObject({ release: 'ENABLED' });
      expect(view?.globalAc.every((cell) => cell === 'APPLIES')).toBe(true);
    } finally {
      f.cleanup();
    }
  });

  test('ADR-007 2a / INV-AUTHZ-045 a signed staging manifest names school capabilities for the projection only: closed catalogue, unknown and non-school ids dropped', () => {
    const f = fixture();
    try {
      f.payload.admitted_requirements = [
        'BP-ATTENDANCE-POLICY-001',
        'BP-GRADE-PUBLISH-001',
        'BP-NOT-A-CAPABILITY-001',
        'BP-TENANT-PROVISION-001',
      ];
      f.write();
      const result = resolveStagingReleaseAdmission(f.env);
      expect([...result.projection].sort()).toEqual([
        'BP-ATTENDANCE-POLICY-001',
        'BP-GRADE-PUBLISH-001',
      ]);
      // Projection never widens the identity or finance admission sets.
      expect(result.admitted.has('BP-ATTENDANCE-POLICY-001' as never)).toBe(
        false,
      );
      expect(result.finance.admitted.size).toBe(0);
      expect(Object.isFrozen(result.projection)).toBe(true);
    } finally {
      f.cleanup();
    }
  });

  test('ADR-007 2a / INV-AUTHZ-045 an unconfigured runtime has an empty projection', () => {
    expect(
      resolveStagingReleaseAdmission({ NODE_ENV: 'development' }).projection
        .size,
    ).toBe(0);
  });

  test('E9 / INV-AUTHZ-045 finance cell overrides exist only for rows the manifest admits', () => {
    const f = fixture();
    try {
      f.payload.admitted_requirements = ['BP-FEE-ITEM-001'];
      Object.assign(f.payload.cells, {
        'BP-FEE-ITEM-001': { '005': 'APPLIES' },
        'BP-INVOICE-ISSUE-001': { '005': 'APPLIES' },
      });
      f.write();
      const result = resolveStagingReleaseAdmission(f.env);
      expect(Object.keys(result.finance.cellOverrides)).toEqual([
        'BP-FEE-ITEM-001',
      ]);
    } finally {
      f.cleanup();
    }
  });

  test('INV-AUTHZ-045 admission sets cannot be widened after construction', () => {
    const f = fixture();
    try {
      const resolved = resolveStagingReleaseAdmission(f.env);
      const before = [...resolved.admitted];
      expect(() =>
        (resolved.admitted as Set<IdentityRequirementId>).add(
          'BP-GUARDIAN-LINK-001',
        ),
      ).toThrow(TypeError);
      expect(() =>
        (resolved.admitted as Set<IdentityRequirementId>).clear(),
      ).toThrow(TypeError);
      expect([...resolved.admitted]).toEqual(before);
      expect(() =>
        (resolved.finance.admitted as Set<string>).add('BP-FEE-ITEM-001'),
      ).toThrow(TypeError);
      expect(() =>
        (
          SIGNED_PROFILE_ADMITTED_REQUIREMENTS as Set<IdentityRequirementId>
        ).add('BP-INVITATION-ISSUE-001'),
      ).toThrow(TypeError);
      expect(SIGNED_PROFILE_ADMITTED_REQUIREMENTS.size).toBe(0);
    } finally {
      f.cleanup();
    }
  });

  test('INV-AUTHZ-045 a restricted runtime offered only a release environment id refuses', () => {
    expect(() =>
      resolveStagingReleaseAdmission({
        NODE_ENV: 'production',
        RELEASE_ENVIRONMENT_ID: 'local-test',
      }),
    ).toThrow('Staging release authority refused in restricted runtime');
  });
});
