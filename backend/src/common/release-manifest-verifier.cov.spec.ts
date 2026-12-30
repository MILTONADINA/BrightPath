import { generateKeyPairSync, sign } from 'crypto';
import { verifyQuorum } from './release-manifest-verifier';

describe('verifyQuorum coverage gaps', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const key = (over: Record<string, unknown> = {}) => ({
    key_id: 'k1',
    algorithm: 'ed25519',
    public_key_pem: pem,
    roles: ['release_approver'],
    valid_from: '2026-01-01T00:00:00Z',
    valid_until: '2027-01-01T00:00:00Z',
    revoked_at: null,
    ...over,
  });
  const reg = (k: unknown) =>
    ({
      registry_version: 1,
      keys: [k],
      quorum: { ADMIT: { role: 'release_approver', threshold: 1 } },
    }) as never;
  const now = new Date('2026-11-10T12:00:00Z');
  const goodSig = sign(null, Buffer.from('payload'), privateKey).toString(
    'base64',
  );

  it('rejects a signature whose algorithm differs from the pinned key algorithm', () => {
    const sigs = [
      { key_id: 'k1', algorithm: 'rsa', signature: goodSig },
    ] as never;
    expect(verifyQuorum('payload', sigs, reg(key()), 'ADMIT', now)).toBe(
      'SIGNATURE_INVALID',
    );
  });

  it('rejects a signature that is not 64 bytes', () => {
    const sigs = [
      { key_id: 'k1', algorithm: 'ed25519', signature: 'AAAA' },
    ] as never;
    expect(verifyQuorum('payload', sigs, reg(key()), 'ADMIT', now)).toBe(
      'SIGNATURE_INVALID',
    );
  });

  it('rejects when the pinned PEM cannot be parsed', () => {
    const sigs = [
      { key_id: 'k1', algorithm: 'ed25519', signature: goodSig },
    ] as never;
    expect(
      verifyQuorum(
        'payload',
        sigs,
        reg(key({ public_key_pem: 'garbage' })),
        'ADMIT',
        now,
      ),
    ).toBe('SIGNATURE_INVALID');
  });

  it('accepts a valid signature', () => {
    const sigs = [
      { key_id: 'k1', algorithm: 'ed25519', signature: goodSig },
    ] as never;
    expect(verifyQuorum('payload', sigs, reg(key()), 'ADMIT', now)).toBeNull();
  });
});
