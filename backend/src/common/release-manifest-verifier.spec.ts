import { generateKeyPairSync, sign, type KeyObject } from 'crypto';
import {
  parseManifest,
  sha256Hex,
  verifyQuorum,
  verifyReleaseManifest,
  type ReleaseSignature,
} from './release-manifest-verifier';
import {
  PINNED_RELEASE_TRUST_REGISTRY,
  type ReleaseSignerRole,
  type ReleaseTrustedKey,
  type ReleaseTrustRegistry,
} from './release-trust-registry';

/** Feature 08 FR-005 (BP-RELEASE-TRUST-001, BP-RELEASE-AC-006): the strict pure verifier. */

const NOW = new Date('2026-11-10T12:00:00Z');
const D = (c: string) => c.repeat(64);

function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    pem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    privateKey,
  };
}

function trusted(
  id: string,
  pem: string,
  roles: ReleaseSignerRole[],
  over: Partial<ReleaseTrustedKey> = {},
): ReleaseTrustedKey {
  return {
    key_id: id,
    algorithm: 'ed25519',
    public_key_pem: pem,
    roles,
    valid_from: '2026-01-01T00:00:00Z',
    valid_until: '2027-01-01T00:00:00Z',
    revoked_at: null,
    ...over,
  };
}

function registry(
  keys: ReleaseTrustedKey[],
  threshold = 1,
): ReleaseTrustRegistry {
  return {
    registry_version: 1,
    keys,
    quorum: {
      ADMIT: { role: 'release_approver', threshold },
      ACTIVATE: { role: 'promoter', threshold: 1 },
      SUSPEND: { role: 'emergency_suspend', threshold: 1 },
      REVOKE: { role: 'emergency_disable', threshold: 1 },
      ROLLBACK: { role: 'emergency_disable', threshold: 1 },
    },
  };
}

function manifest(over: Record<string, unknown> = {}): string {
  return JSON.stringify({
    schema_version: 1,
    manifest_id: 'first-school-2026-11',
    sequence: 2,
    predecessor_digest: D('a'),
    not_before: '2026-11-01T00:00:00Z',
    not_after: '2026-12-01T00:00:00Z',
    target_environment: 'staging',
    cohort_key: 'first-school',
    profile: {
      profile_key: 'first-school-portal-v1',
      version: 1,
      bindings: {
        jurisdiction: 'j',
        institution: 'i',
        locale: 'en',
        device: 'd',
        identity: 'id',
        provider: 'p',
        journey_data_owner: 'o',
      },
    },
    artifact_set_digest: D('b'),
    operation_catalogue_digest: D('c'),
    dependency_graph_digest: D('d'),
    configuration_digest: D('e'),
    evidence_digest: D('f'),
    issuer: 'release-lane',
    provenance: { commit_sha: '1'.repeat(40), ci_run_ref: 'run-1' },
    controls: { suspendable: true, revocable: true, rollback_to_digest: null },
    enabled_operations: ['ATTENDANCE_SESSION_OPEN'],
    ...over,
  });
}

function sig(bytes: string, keyId: string, key: KeyObject): ReleaseSignature {
  return {
    key_id: keyId,
    algorithm: 'ed25519',
    signature: sign(null, Buffer.from(bytes, 'utf8'), key).toString('base64'),
  };
}

const approver = keyPair();
const other = keyPair();
const ctx = {
  environment: 'staging',
  now: NOW,
  predecessor: { sequence: 1, digest: D('a') },
  provenanceVerified: true,
};

describe('FR-005 release manifest verifier (BP-RELEASE-AC-006)', () => {
  const reg = registry([trusted('k1', approver.pem, ['release_approver'])]);

  it('verifies a correctly signed, in-sequence, ancestry-clean manifest', () => {
    const bytes = manifest();
    const out = verifyReleaseManifest(
      bytes,
      [sig(bytes, 'k1', approver.privateKey)],
      reg,
      ctx,
    );
    expect(out).toEqual({
      ok: true,
      manifest: expect.any(Object),
      digest: sha256Hex(bytes),
    });
  });

  it('denies everything against the pinned (empty) registry: no key is established yet', () => {
    const bytes = manifest();
    const out = verifyReleaseManifest(
      bytes,
      [sig(bytes, 'k1', approver.privateKey)],
      PINNED_RELEASE_TRUST_REGISTRY,
      ctx,
    );
    expect(out).toEqual({ ok: false, code: 'KEY_UNKNOWN' });
  });

  it.each([
    ['unknown key', 'kX', approver.privateKey, reg, 'KEY_UNKNOWN'],
    [
      'revoked key',
      'k1',
      approver.privateKey,
      registry([
        trusted('k1', approver.pem, ['release_approver'], {
          revoked_at: '2026-11-01T00:00:00Z',
        }),
      ]),
      'KEY_REVOKED',
    ],
    [
      'expired key',
      'k1',
      approver.privateKey,
      registry([
        trusted('k1', approver.pem, ['release_approver'], {
          valid_until: '2026-11-01T00:00:00Z',
        }),
      ]),
      'KEY_EXPIRED',
    ],
    [
      'wrong key (signature by another private key)',
      'k1',
      other.privateKey,
      reg,
      'SIGNATURE_INVALID',
    ],
    [
      'valid signature by a key without the approver role',
      'k1',
      approver.privateKey,
      registry([trusted('k1', approver.pem, ['build_attester'])]),
      'QUORUM_INSUFFICIENT',
    ],
  ] as const)('denies %s', (_name, keyId, priv, r, code) => {
    const bytes = manifest();
    expect(
      verifyReleaseManifest(bytes, [sig(bytes, keyId, priv)], r, ctx),
    ).toEqual({
      ok: false,
      code,
    });
  });

  it('ignores a self-declared key inside the manifest (forged key proves nothing)', () => {
    const bytes = manifest({ issuer_public_key: other.pem });
    expect(
      verifyReleaseManifest(
        bytes,
        [sig(bytes, 'kself', other.privateKey)],
        reg,
        ctx,
      ),
    ).toEqual({
      ok: false,
      code: 'KEY_UNKNOWN',
    });
  });

  it('refuses insufficient and conflicting quorum', () => {
    const two = registry(
      [
        trusted('k1', approver.pem, ['release_approver']),
        trusted('k2', other.pem, ['release_approver']),
      ],
      2,
    );
    const bytes = manifest();
    const one = sig(bytes, 'k1', approver.privateKey);
    expect(verifyReleaseManifest(bytes, [one], two, ctx)).toEqual({
      ok: false,
      code: 'QUORUM_INSUFFICIENT',
    });
    expect(verifyReleaseManifest(bytes, [one, one], two, ctx)).toEqual({
      ok: false,
      code: 'QUORUM_INSUFFICIENT',
    });
    expect(
      verifyReleaseManifest(
        bytes,
        [one, sig(bytes, 'k2', other.privateKey)],
        two,
        ctx,
      ).ok,
    ).toBe(true);
    expect(verifyReleaseManifest(bytes, [], reg, ctx)).toEqual({
      ok: false,
      code: 'QUORUM_INSUFFICIENT',
    });
  });

  it('accepts either key during a rotation overlap window', () => {
    const rotated = registry([
      trusted('old', approver.pem, ['release_approver'], {
        valid_until: '2026-11-15T00:00:00Z',
      }),
      trusted('new', other.pem, ['release_approver'], {
        valid_from: '2026-11-05T00:00:00Z',
      }),
    ]);
    const bytes = manifest();
    expect(
      verifyReleaseManifest(
        bytes,
        [sig(bytes, 'old', approver.privateKey)],
        rotated,
        ctx,
      ).ok,
    ).toBe(true);
    expect(
      verifyReleaseManifest(
        bytes,
        [sig(bytes, 'new', other.privateKey)],
        rotated,
        ctx,
      ).ok,
    ).toBe(true);
  });

  it('denies sequence replay, wrong predecessor, wrong environment and expired window', () => {
    const check = (over: Record<string, unknown>, c = ctx) => {
      const bytes = manifest(over);
      return verifyReleaseManifest(
        bytes,
        [sig(bytes, 'k1', approver.privateKey)],
        reg,
        c,
      );
    };
    expect(check({ sequence: 1 })).toEqual({
      ok: false,
      code: 'SEQUENCE_REPLAY',
    });
    expect(check({ predecessor_digest: D('9') })).toEqual({
      ok: false,
      code: 'SEQUENCE_REPLAY',
    });
    expect(check({ target_environment: 'production' })).toEqual({
      ok: false,
      code: 'ENV_MISMATCH',
    });
    expect(check({ not_after: '2026-11-05T00:00:00Z' })).toEqual({
      ok: false,
      code: 'WINDOW_INVALID',
    });
    expect(check({}, { ...ctx, provenanceVerified: false })).toEqual({
      ok: false,
      code: 'PROVENANCE_BROKEN',
    });
  });

  it('allows a rollback only under the emergency-disable quorum', () => {
    const emergency = keyPair();
    const both = registry([
      trusted('k1', approver.pem, ['release_approver']),
      trusted('e1', emergency.pem, ['emergency_disable']),
    ]);
    const bytes = manifest({
      controls: {
        suspendable: true,
        revocable: true,
        rollback_to_digest: D('a'),
      },
    });
    expect(
      verifyReleaseManifest(
        bytes,
        [sig(bytes, 'k1', approver.privateKey)],
        both,
        ctx,
      ),
    ).toEqual({
      ok: false,
      code: 'ROLLBACK_UNAUTHORIZED',
    });
    expect(
      verifyReleaseManifest(
        bytes,
        [sig(bytes, 'e1', emergency.privateKey)],
        both,
        ctx,
      ).ok,
    ).toBe(true);
  });

  it('refuses a profile missing any binding (BP-BLUEPRINT-0334-R02-AC-001)', () => {
    const bytes = manifest({
      profile: {
        profile_key: 'p',
        version: 1,
        bindings: { jurisdiction: 'j' },
      },
    });
    expect(parseManifest(bytes)).toBeNull();
    expect(verifyReleaseManifest(bytes, [], reg, ctx)).toEqual({
      ok: false,
      code: 'MANIFEST_INVALID',
    });
  });

  it('verifyQuorum fails closed on a non-positive threshold', () => {
    const bad = registry(
      [trusted('k1', approver.pem, ['release_approver'])],
      0,
    );
    expect(
      verifyQuorum(
        'x',
        [sig('x', 'k1', approver.privateKey)],
        bad,
        'ADMIT',
        NOW,
      ),
    ).toBe('QUORUM_INSUFFICIENT');
  });
});
