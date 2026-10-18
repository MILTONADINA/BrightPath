import {
  bootPolicyDocument,
  encodeCanonical,
  type FixtureKey,
  fixtureKey,
  verifiedPolicy,
} from '../../test/support/release-authority-fixture';
import { canonicalJson } from './canonical-json';
import { operationCatalogue } from './operation-catalogue';
import {
  NO_TRUST_ROOT,
  isoInstant,
  verifyBootPolicy,
  verifyQuorum,
} from './release-trust';
import { createHash, sign } from 'node:crypto';

/** INV-AUTHZ-032 / RELEASE-AUTH-AC-002, AC-006: trust root and quorum. */
describe('boot policy and signature quorum (INV-AUTHZ-032)', () => {
  const catalogue = operationCatalogue();
  const approver = fixtureKey('approver-one');
  const second = fixtureKey('approver-two');
  const at = new Date('2026-12-01T00:00:00.000Z');
  const message = Buffer.from('exact signed bytes', 'utf8');
  const signature = (
    key: FixtureKey,
    role = 'release-approver',
    bytes = message,
  ) => ({
    key_id: key.keyId,
    role,
    signature: sign(null, bytes, key.privateKey).toString('base64'),
  });
  const verify = (document: Record<string, unknown>) => {
    const { bytes, digest } = encodeCanonical(document);
    return verifyBootPolicy(bytes, digest, catalogue);
  };

  it('is NO_TRUST_ROOT by default and frozen', () => {
    expect(NO_TRUST_ROOT).toEqual({ state: 'NO_TRUST_ROOT' });
    expect(Object.isFrozen(NO_TRUST_ROOT)).toBe(true);
  });

  it('verifies canonical bytes that match the independent pin', () => {
    const state = verify(bootPolicyDocument([approver]));
    expect(state.state).toBe('VERIFIED');
    if (state.state !== 'VERIFIED') return;
    expect(state.policy.keys.get('approver-one')?.roles).toEqual([
      'release-approver',
    ]);
    expect(state.policy.quorum.ADMIT_PROFILE.threshold).toBe(1);
    expect(state.policy.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('refuses bytes whose digest is not the pinned digest', () => {
    const { bytes } = encodeCanonical(bootPolicyDocument([approver]));
    const other = encodeCanonical(bootPolicyDocument([second]));
    expect(verifyBootPolicy(bytes, other.digest, catalogue).state).toBe(
      'INVALID',
    );
  });

  it('refuses non-canonical bytes even with a matching pin', () => {
    const text = JSON.stringify(bootPolicyDocument([approver]), null, 2);
    const bytes = Buffer.from(text, 'utf8');
    const digest = `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
    expect(verifyBootPolicy(bytes, digest, catalogue).state).toBe('INVALID');
  });

  const keyEntry = (patch: Record<string, unknown>) => {
    const document = bootPolicyDocument([approver]);
    const keys = document.keys as Record<string, unknown>[];
    return { ...document, keys: [{ ...keys[0], ...patch }] };
  };

  it.each([
    [
      'an unknown top-level field',
      { ...bootPolicyDocument([approver]), extra: 1 },
    ],
    ['a wrong schema', bootPolicyDocument([approver], { schema: 'x/v0' })],
    ['a numeric policy id', bootPolicyDocument([approver], { policy_id: 7 })],
    ['no environments', bootPolicyDocument([approver], { environments: [] })],
    [
      'a malformed environment',
      bootPolicyDocument([approver], {
        environments: [{ vercel_env: 'production' }],
      }),
    ],
    [
      'an empty project id',
      bootPolicyDocument([approver], {
        environments: [{ vercel_env: 'production', project_id: '' }],
      }),
    ],
    [
      'no accepted manifest schema',
      bootPolicyDocument([approver], { accepted_manifest_schemas: [] }),
    ],
    [
      'a non-string manifest schema',
      bootPolicyDocument([approver], { accepted_manifest_schemas: [1] }),
    ],
    ['no keys', bootPolicyDocument([])],
    ['a non-ed25519 algorithm', keyEntry({ algorithm: 'rsa' })],
    ['a short public key', keyEntry({ public_key: 'AAAA' })],
    ['an unknown role', keyEntry({ roles: ['root-of-all'] })],
    [
      'a repeated role',
      keyEntry({ roles: ['release-approver', 'release-approver'] }),
    ],
    ['no roles', keyEntry({ roles: [] })],
    [
      'an inverted key window',
      keyEntry({
        not_before: '2027-12-31T00:00:00.000Z',
        not_after: '2026-01-01T00:00:00.000Z',
      }),
    ],
    ['a non-ISO key instant', keyEntry({ not_before: '2026-01-01' })],
    ['a string revocation flag', keyEntry({ revoked: 'no' })],
    ['an unknown key field', keyEntry({ comment: 'self-declared' })],
    ['a malformed key id', keyEntry({ key_id: 'X' })],
    [
      'a duplicate key id',
      bootPolicyDocument([approver, { ...second, keyId: 'approver-one' }]),
    ],
    ['a non-object quorum', bootPolicyDocument([approver], { quorum: 'any' })],
    [
      'a zero threshold',
      bootPolicyDocument([approver], {
        quorum: { ADMIT_PROFILE: { role: 'release-approver', threshold: 0 } },
      }),
    ],
    [
      'an unsatisfiable threshold',
      bootPolicyDocument([approver], {
        quorum: { ADMIT_PROFILE: { role: 'release-approver', threshold: 2 } },
      }),
    ],
    [
      'a quorum for the wrong role',
      bootPolicyDocument([approver], {
        quorum: { ADMIT_PROFILE: { role: 'build-attester', threshold: 1 } },
      }),
    ],
    [
      'an extra quorum action',
      bootPolicyDocument([approver], {
        quorum: {
          ADMIT_PROFILE: { role: 'release-approver', threshold: 1 },
          ENABLE_ALL: { role: 'release-approver', threshold: 1 },
        },
      }),
    ],
    [
      'a control-plane operation that is not a probe',
      bootPolicyDocument([approver], {
        control_plane_operations: ['http.HealthController.getDatabaseHealth'],
      }),
    ],
    [
      'an uncatalogued control-plane operation',
      bootPolicyDocument([approver], {
        control_plane_operations: ['http.Ghost.handler'],
      }),
    ],
  ])('refuses %s', (_label, document) => {
    expect(verify(document as Record<string, unknown>).state).toBe('INVALID');
  });

  it('parses only exact ISO instants', () => {
    expect(isoInstant('2026-12-01T00:00:00.000Z')).toEqual(at);
    expect(isoInstant('2026-12-01')).toBeNull();
    expect(isoInstant('not a date')).toBeNull();
    expect(isoInstant(5)).toBeNull();
  });

  describe('quorum', () => {
    const policy = verifiedPolicy([approver, second]);
    const pairPolicy = verifiedPolicy([approver, second], {
      quorum: { ADMIT_PROFILE: { role: 'release-approver', threshold: 2 } },
    });

    it('accepts one valid authorized signature at threshold one', () => {
      expect(
        verifyQuorum(
          message,
          [signature(approver)],
          policy,
          'ADMIT_PROFILE',
          at,
        ),
      ).toEqual([]);
    });

    it('requires distinct keys to reach a higher threshold', () => {
      expect(
        verifyQuorum(
          message,
          [signature(approver), signature(second)],
          pairPolicy,
          'ADMIT_PROFILE',
          at,
        ),
      ).toEqual([]);
      expect(
        verifyQuorum(
          message,
          [signature(approver), signature(approver)],
          pairPolicy,
          'ADMIT_PROFILE',
          at,
        ),
      ).toEqual(expect.arrayContaining(['DUPLICATE_SIGNER', 'QUORUM_NOT_MET']));
    });

    it.each([
      ['no signatures', [], 'SIGNATURES_MALFORMED'],
      ['a non-array', 'sig', 'SIGNATURES_MALFORMED'],
      [
        'a malformed entry',
        [{ key_id: 'approver-one' }],
        'SIGNATURES_MALFORMED',
      ],
      ['an unknown key', [signature(fixtureKey('stranger'))], 'UNKNOWN_KEY'],
      [
        'a signature over other bytes',
        [signature(approver, 'release-approver', Buffer.from('other'))],
        'SIGNATURE_INVALID',
      ],
      [
        'a truncated signature',
        [{ ...signature(approver), signature: 'AAAA' }],
        'SIGNATURE_INVALID',
      ],
      [
        'a role the key does not hold',
        [signature(approver, 'boot-root')],
        'ROLE_NOT_AUTHORIZED',
      ],
    ])('refuses %s', (_label, signatures, finding) => {
      expect(
        verifyQuorum(message, signatures, policy, 'ADMIT_PROFILE', at),
      ).toEqual(expect.arrayContaining([finding, 'QUORUM_NOT_MET']));
    });

    it('refuses a revoked key and a key outside its validity window', () => {
      const revoked = fixtureKey('revoked-key', ['release-approver'], {
        revoked: true,
      });
      const expired = fixtureKey('expired-key', ['release-approver'], {
        notBefore: '2025-01-01T00:00:00.000Z',
        notAfter: '2026-06-01T00:00:00.000Z',
      });
      const holder = verifiedPolicy([approver, revoked, expired]);
      expect(
        verifyQuorum(
          message,
          [signature(revoked)],
          holder,
          'ADMIT_PROFILE',
          at,
        ),
      ).toContain('KEY_REVOKED');
      expect(
        verifyQuorum(
          message,
          [signature(expired)],
          holder,
          'ADMIT_PROFILE',
          at,
        ),
      ).toContain('KEY_NOT_VALID_AT_TIME');
    });

    it('refuses a key that holds a different role even when the signature verifies', () => {
      const attester = fixtureKey('attester-key', ['build-attester']);
      const holder = verifiedPolicy([approver, attester]);
      expect(
        verifyQuorum(
          message,
          [signature(attester)],
          holder,
          'ADMIT_PROFILE',
          at,
        ),
      ).toContain('ROLE_NOT_AUTHORIZED');
    });

    it('fails closed when one bad signer accompanies a satisfied quorum', () => {
      expect(
        verifyQuorum(
          message,
          [signature(approver), signature(fixtureKey('stranger'))],
          policy,
          'ADMIT_PROFILE',
          at,
        ),
      ).toEqual(['UNKNOWN_KEY']);
    });
  });

  it('keeps its canonical encoder deterministic for signed documents', () => {
    expect(canonicalJson(bootPolicyDocument([approver]))).toBe(
      canonicalJson(JSON.parse(JSON.stringify(bootPolicyDocument([approver])))),
    );
  });
});
