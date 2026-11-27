import { generateKeyPairSync, sign } from 'crypto';
import {
  sha256Hex,
  verifyReleaseManifest,
  type ReleaseVerificationCode,
} from '../common/release-manifest-verifier';
import {
  PINNED_RELEASE_TRUST_REGISTRY,
  type ReleaseSignerRole,
  type ReleaseTrustRegistry,
  type ReleaseTrustedKey,
} from '../common/release-trust-registry';

const NOW = new Date('2026-11-10T12:00:00Z');
const D = (c: string) => c.repeat(64);
const pair = () => generateKeyPairSync('ed25519');
const good = pair();
const other = pair();
const pem = (k: ReturnType<typeof pair>) =>
  k.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const key = (
  id: string,
  k: ReturnType<typeof pair>,
  roles: ReleaseSignerRole[],
  over: Partial<ReleaseTrustedKey> = {},
): ReleaseTrustedKey => ({
  key_id: id,
  algorithm: 'ed25519',
  public_key_pem: pem(k),
  roles,
  valid_from: '2026-01-01T00:00:00Z',
  valid_until: '2027-01-01T00:00:00Z',
  revoked_at: null,
  ...over,
});
const registry = (keys: ReleaseTrustedKey[]): ReleaseTrustRegistry => ({
  ...PINNED_RELEASE_TRUST_REGISTRY,
  registry_version: 1,
  keys,
});
const manifest = (over: Record<string, unknown> = {}, rollback = false) =>
  JSON.stringify({
    schema_version: 1,
    manifest_id: 'm1',
    sequence: 5,
    predecessor_digest: D('a'),
    not_before: '2026-11-01T00:00:00Z',
    not_after: '2026-12-01T00:00:00Z',
    target_environment: 'staging',
    cohort_key: 'first-school',
    profile: {
      profile_key: 'p1',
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
    controls: {
      suspendable: true,
      revocable: true,
      rollback_to_digest: rollback ? D('8') : null,
    },
    enabled_operations: [],
    ...over,
  });
const sig = (
  id: string,
  payload: string,
  k: ReturnType<typeof pair> = good,
) => ({
  key_id: id,
  algorithm: 'ed25519',
  signature: sign(null, Buffer.from(payload), k.privateKey).toString('base64'),
});
const ctx = (over = {}) => ({
  environment: 'staging',
  now: NOW,
  predecessor: { sequence: 4, digest: D('a') },
  provenanceVerified: true,
  ...over,
});
const code = (
  bytes: string,
  sigs: ReturnType<typeof sig>[],
  reg: ReleaseTrustRegistry,
  c = ctx(),
): ReleaseVerificationCode | 'OK' => {
  const r = verifyReleaseManifest(bytes, sigs, reg, c);
  return r.ok ? 'OK' : r.code;
};
const approver = key('a1', good, ['release_approver']);

describe('feature 08 release trust proof', () => {
  const bytes = manifest();

  it('FR-005 BP-RELEASE-TRUST-001: a correctly signed, in-sequence, provenance-verified manifest verifies and yields its digest', () => {
    const r = verifyReleaseManifest(
      bytes,
      [sig('a1', bytes)],
      registry([approver]),
      ctx(),
    );
    expect(r).toMatchObject({ ok: true, digest: sha256Hex(bytes) });
  });

  it('FR-005 BP-RELEASE-TRUST-001: unknown, revoked, expired and wrong-key signatures each deny, and the empty pinned registry denies everything', () => {
    const s = [sig('a1', bytes)];
    expect(code(bytes, [sig('zz', bytes)], registry([approver]))).toBe(
      'KEY_UNKNOWN',
    );
    expect(code(bytes, s, PINNED_RELEASE_TRUST_REGISTRY)).toBe('KEY_UNKNOWN');
    expect(
      code(
        bytes,
        s,
        registry([
          key('a1', good, ['release_approver'], {
            revoked_at: '2026-11-10T11:00:00Z',
          }),
        ]),
      ),
    ).toBe('KEY_REVOKED');
    expect(
      code(
        bytes,
        s,
        registry([
          key('a1', good, ['release_approver'], {
            valid_until: '2026-11-10T12:00:00Z',
          }),
        ]),
      ),
    ).toBe('KEY_EXPIRED');
    expect(code(bytes, [sig('a1', bytes, other)], registry([approver]))).toBe(
      'SIGNATURE_INVALID',
    );
  });

  it('FR-005 BP-RELEASE-TRUST-001: a valid signature by a key without the required role, a duplicate signer and a tampered body deny', () => {
    const promoter = key('a1', good, ['promoter']);
    expect(code(bytes, [sig('a1', bytes)], registry([promoter]))).toBe(
      'QUORUM_INSUFFICIENT',
    );
    expect(
      code(bytes, [sig('a1', bytes), sig('a1', bytes)], registry([approver])),
    ).toBe('QUORUM_INSUFFICIENT');
    expect(code(bytes + ' ', [sig('a1', bytes)], registry([approver]))).toBe(
      'SIGNATURE_INVALID',
    );
  });

  it('FR-005 BP-RELEASE-TRUST-001: a self-supplied key inside the manifest never authorizes the signature', () => {
    const forged = manifest({
      authorized_keys: [{ key_id: 'x1', public_key_pem: pem(other) }],
    });
    expect(code(forged, [sig('x1', forged, other)], registry([approver]))).toBe(
      'KEY_UNKNOWN',
    );
  });

  it('FR-005 BP-RELEASE-TRUST-001: a replayed or lower sequence, a broken predecessor link and failed provenance deny', () => {
    const r = registry([approver]);
    const at = (m: string, c = ctx()) => code(m, [sig('a1', m)], r, c);
    expect(at(manifest({ sequence: 4 }))).toBe('SEQUENCE_REPLAY');
    expect(at(manifest({ sequence: 3 }))).toBe('SEQUENCE_REPLAY');
    expect(at(manifest({ predecessor_digest: D('9') }))).toBe(
      'SEQUENCE_REPLAY',
    );
    expect(at(bytes, ctx({ provenanceVerified: false }))).toBe(
      'PROVENANCE_BROKEN',
    );
    expect(at(bytes, ctx({ environment: 'production' }))).toBe('ENV_MISMATCH');
    expect(at(bytes, ctx({ now: new Date('2026-12-01T00:00:00Z') }))).toBe(
      'WINDOW_INVALID',
    );
  });

  it('FR-005 BP-RELEASE-TRUST-001: a rollback is denied for an approver and allowed only for an emergency_disable signer', () => {
    const rb = manifest({ sequence: 5 }, true);
    const emergency = key('e1', other, ['emergency_disable']);
    expect(code(rb, [sig('a1', rb)], registry([approver, emergency]))).toBe(
      'ROLLBACK_UNAUTHORIZED',
    );
    expect(
      code(rb, [sig('e1', rb, other)], registry([approver, emergency])),
    ).toBe('OK');
  });

  it('FR-005 BP-RELEASE-TRUST-001: during a key rotation overlap both keys verify, and after the old key retires only the new key does', () => {
    const oldKey = key('old', good, ['release_approver'], {
      valid_until: '2026-11-10T13:00:00Z',
    });
    const newKey = key('new', other, ['release_approver'], {
      valid_from: '2026-11-10T11:00:00Z',
    });
    const r = registry([oldKey, newKey]);
    expect(code(bytes, [sig('old', bytes)], r)).toBe('OK');
    expect(code(bytes, [sig('new', bytes, other)], r)).toBe('OK');
    const later = ctx({ now: new Date('2026-11-10T14:00:00Z') });
    expect(code(bytes, [sig('old', bytes)], r, later)).toBe('KEY_EXPIRED');
    expect(code(bytes, [sig('new', bytes, other)], r, later)).toBe('OK');
  });
});
