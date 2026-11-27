/**
 * RELEASE-AUTH-AC-002 (independent trust root) and RELEASE-AUTH-AC-005 (fixed
 * TCB), INV-AUTHZ-040. Throwaway Ed25519 keys are generated at runtime.
 */
import { generateKeyPairSync } from 'crypto';
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_TCB,
  type BootPolicy,
} from './release-authority.types';
import {
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const owner = testSigner('owner-online-1');
const basePolicy = () =>
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]);
const install = (policy: BootPolicy) => {
  const bytes = JSON.stringify(policy);
  return { bytes, anchor: sha256Digest(bytes) };
};
const findingsOf = (policy: BootPolicy, observed = testObservation()) => {
  const { bytes, anchor } = install(policy);
  const verdict = verifyBootPolicy(bytes, anchor, observed);
  return verdict.ok ? [] : verdict.findings;
};

describe('RELEASE-AUTH-AC-002 independent boot trust root', () => {
  it('accepts the exact anchored policy for this target and returns its digest', () => {
    const { bytes, anchor } = install(basePolicy());
    const verdict = verifyBootPolicy(bytes, anchor, testObservation());
    expect(verdict).toEqual(
      expect.objectContaining({ ok: true, policy_digest: anchor }),
    );
  });

  it('no installed policy, anchor or observation fails closed', () => {
    const { bytes, anchor } = install(basePolicy());
    expect(verifyBootPolicy(null, anchor, testObservation())).toEqual({
      ok: false,
      findings: ['BOOT_POLICY_NOT_INSTALLED'],
    });
    expect(verifyBootPolicy(bytes, null, testObservation()).ok).toBe(false);
    expect(verifyBootPolicy(bytes, anchor, null).ok).toBe(false);
  });

  it('replacing policy bytes without the separately installed anchor fails readiness', () => {
    const { anchor } = install(basePolicy());
    const swapped = JSON.stringify(basePolicy()).replace(
      '"policy_version":1',
      '"policy_version":2',
    );
    expect(verifyBootPolicy(swapped, anchor, testObservation())).toEqual({
      ok: false,
      findings: ['BOOT_POLICY_ANCHOR_MISMATCH'],
    });
  });

  it.each([
    [
      'verifier',
      { verifier_digest: sha256Digest('other-verifier') },
      'VERIFIER_DIGEST_MISMATCH',
    ],
    [
      'schema',
      {
        manifest_schema_digests: {
          artifact: sha256Digest('x'),
          profile: sha256Digest('y'),
        },
      },
      'MANIFEST_SCHEMA_DIGEST_MISMATCH',
    ],
    [
      'project/environment',
      {
        deployment_targets: [
          {
            kind: 'VERCEL',
            project_id: 'prj_other',
            environment: 'production',
          },
        ],
      },
      'DEPLOYMENT_TARGET_NOT_BOUND',
    ],
    [
      'algorithm',
      {
        keys: [
          {
            key_id: 'k',
            algorithm: 'rsa',
            public_key: owner.publicKeyB64,
            roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER'],
            revoked: false,
          },
        ],
      },
      'KEY_ALGORITHM_REFUSED:0',
    ],
    [
      'quorum',
      {
        quorum: {
          ADMIT_ARTIFACT: { role: 'ARTIFACT_SIGNER', threshold: 2 },
          ADMIT_PROFILE: { role: 'PROFILE_SIGNER', threshold: 1 },
          APPROVE_WIDENING: { role: 'OWNER_APPROVER', threshold: 1 },
        },
      },
      'QUORUM_UNSATISFIABLE:ADMIT_ARTIFACT',
    ],
  ] as const)(
    'a %s that the running artifact does not observe is refused',
    (_name, override, finding) => {
      expect(
        findingsOf({ ...basePolicy(), ...(override as Partial<BootPolicy>) }),
      ).toContain(finding);
    },
  );

  it('an observed catalogue/verifier/target change without a new policy fails', () => {
    expect(
      findingsOf(
        basePolicy(),
        testObservation({ verifier_digest: sha256Digest('rebuilt') }),
      ),
    ).toContain('VERIFIER_DIGEST_MISMATCH');
    expect(
      findingsOf(basePolicy(), testObservation({ target: null })),
    ).toContain('DEPLOYMENT_TARGET_UNKNOWN');
    expect(
      findingsOf(basePolicy(), testObservation({ catalogue_ids: new Set() })),
    ).toContain('CONTROL_PLANE_NOT_CATALOGUED:backend:GET /api/v1/health');
  });

  it('refuses private key material in place of a public verification key', () => {
    const { privateKey } = generateKeyPairSync('ed25519');
    const pkcs8 = privateKey
      .export({ format: 'der', type: 'pkcs8' })
      .toString('base64');
    const policy = basePolicy();
    policy.keys[0].public_key = pkcs8;
    expect(findingsOf(policy)).toContain('KEY_NOT_ED25519_PUBLIC:0');
  });

  it('a recovery-root key cannot be a quorum role and an unknown field is refused', () => {
    const policy = basePolicy();
    policy.quorum.ADMIT_PROFILE = { role: 'RECOVERY_ROOT', threshold: 1 };
    expect(findingsOf(policy)).toContain('QUORUM_UNSATISFIABLE:ADMIT_PROFILE');
    expect(
      findingsOf({ ...basePolicy(), extra: true } as unknown as BootPolicy),
    ).toContain('policy:UNKNOWN_FIELD:extra');
  });
});

describe('RELEASE-AUTH-AC-005 fixed eight-component TCB', () => {
  it.each(RELEASE_AUTHORITY_TCB.map((c) => [c]))(
    'removing %s fails safely',
    (component) => {
      const tcb = { ...testObservation().tcb_digests };
      delete tcb[component];
      expect(
        findingsOf(basePolicy(), testObservation({ tcb_digests: tcb })),
      ).toEqual([`TCB_COMPONENT_MISSING:${component}`]);
    },
  );

  it.each(RELEASE_AUTHORITY_TCB.map((c) => [c]))(
    'corrupting %s fails safely',
    (component) => {
      const tcb = {
        ...testObservation().tcb_digests,
        [component]: sha256Digest('tampered'),
      };
      expect(
        findingsOf(basePolicy(), testObservation({ tcb_digests: tcb })),
      ).toEqual([`TCB_COMPONENT_CORRUPTED:${component}`]);
    },
  );

  it('a ninth component, a dropped component or a reordered list is refused', () => {
    const p = basePolicy();
    expect(
      findingsOf({
        ...p,
        tcb_components: [
          ...p.tcb_components,
          { component: 'EXTRA' as never, digest: sha256Digest('x') },
        ],
      }),
    ).toContain('TCB_LIST_NOT_EXACT');
    expect(
      findingsOf({ ...p, tcb_components: p.tcb_components.slice(1) }),
    ).toContain('TCB_LIST_NOT_EXACT');
    expect(
      findingsOf({ ...p, tcb_components: [...p.tcb_components].reverse() }),
    ).toContain('TCB_LIST_NOT_EXACT');
  });

  it('adding an exempt control-plane operation in the policy alone is refused', () => {
    const p = basePolicy();
    expect(
      findingsOf({
        ...p,
        control_plane_operations: [
          ...p.control_plane_operations,
          'backend:GET /api/v1/widgets',
        ],
      }),
    ).toContain('CONTROL_PLANE_LIST_NOT_EXACT');
  });

  it('D-CP-1 accepts exactly nine ordered ids and refuses omissions, duplicates and reordering', () => {
    const p = basePolicy();
    expect(p.control_plane_operations).toEqual([
      'backend:GET /api/v1/health',
      'backend:GET /api/v1/health/detailed',
      'control-plane:release-authority.admit-artifact',
      'control-plane:release-authority.admit-profile',
      'control-plane:release-authority.transition',
      'control-plane:release-authority.change-cohort',
      'control-plane:release-authority.revoke-key',
      'control-plane:release-authority.recover',
      'control-plane:release-authority.lookup',
    ]);
    for (const ids of [
      p.control_plane_operations.slice(1),
      [...p.control_plane_operations, p.control_plane_operations[0]],
      [...p.control_plane_operations].reverse(),
    ]) {
      expect(findingsOf({ ...p, control_plane_operations: ids })).toContain(
        'CONTROL_PLANE_LIST_NOT_EXACT',
      );
    }
  });

  it.each([
    ['clock denied', null, 'CLOCK_UNAVAILABLE'],
    ['clock rolled back beyond skew', -60_000, 'CLOCK_SKEW_EXCEEDED'],
    ['clock ahead beyond skew', 60_000, 'CLOCK_SKEW_EXCEEDED'],
  ] as const)('%s fails safely', (_n, skew, finding) => {
    expect(
      findingsOf(basePolicy(), testObservation({ clock_skew_ms: skew })),
    ).toEqual([finding]);
  });

  it('boundary skew exactly at the policy limit is accepted', () => {
    expect(
      findingsOf(basePolicy(), testObservation({ clock_skew_ms: 5000 })),
    ).toEqual([]);
  });
});

describe('RA-REV-F6 boot policy key identity and threshold', () => {
  it('RA-REV-F6-dupkey the same public key under two key ids is refused', () => {
    const p = basePolicy();
    const twin = { ...p.keys[0], key_id: 'owner-twin' };
    expect(findingsOf({ ...p, keys: [...p.keys, twin] })).toContain(
      'KEY_MATERIAL_DUPLICATE:1',
    );
  });

  it('RA-REV-F6-threshold a threshold above 1 is refused, never presented as a quorum', () => {
    const second = testSigner('second-key');
    const p = testPolicy([
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
      { signer: second, roles: ['ARTIFACT_SIGNER'] },
    ]);
    expect(
      findingsOf({
        ...p,
        quorum: {
          ...p.quorum,
          ADMIT_ARTIFACT: { role: 'ARTIFACT_SIGNER', threshold: 2 },
        },
      }),
    ).toContain('QUORUM_UNSATISFIABLE:ADMIT_ARTIFACT');
  });

  it('refuses policy bytes that are not JSON', () => {
    const bytes = '{';
    expect(
      verifyBootPolicy(bytes, sha256Digest(bytes), testObservation()),
    ).toEqual({
      ok: false,
      findings: ['BOOT_POLICY_UNPARSEABLE'],
    });
  });

  it('skips a key whose shape is not closed and refuses bad roles', () => {
    const p = basePolicy();
    const extra = { ...p.keys[0], unexpected: true };
    expect(
      findingsOf({ ...p, keys: [extra] } as BootPolicy).some((f) =>
        f.includes('UNKNOWN_FIELD'),
      ),
    ).toBe(true);
    const badRoles = { ...p.keys[0], roles: ['NOT_A_ROLE'] };
    expect(findingsOf({ ...p, keys: [badRoles] })).toContain(
      'KEY_ROLES_INVALID:0',
    );
  });

  it('refuses a quorum object that is not the closed action map', () => {
    const p = basePolicy();
    expect(
      findingsOf({
        ...p,
        quorum: { ADMIT_ARTIFACT: p.quorum.ADMIT_ARTIFACT },
      } as BootPolicy),
    ).toContain('QUORUM_SHAPE_INVALID');
  });

  it('RA-REV-LOW-dupjson policy bytes that repeat a key are refused', () => {
    const bytes = JSON.stringify(basePolicy()).replace(
      '"policy_version":1',
      '"policy_version":1,"policy_version":2',
    );
    expect(
      verifyBootPolicy(bytes, sha256Digest(bytes), testObservation()),
    ).toEqual({ ok: false, findings: ['BOOT_POLICY_DUPLICATE_KEY'] });
  });
});
