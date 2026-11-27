import {
  fixture,
  registrationInput,
} from '../../test/support/passkey-authenticator-fixture';
import {
  bytesBase64Url,
  passkeyAuditFingerprint,
  passkeyOperationDigest,
  safeEqualBase64Url,
  sensitiveIdentifierDigest,
  stableCredentialLabel,
  storedCredentialPublicKey,
} from './passkey-crypto.helper';

describe('passkey stored-key and identifier boundaries', () => {
  it('decodes canonical COSE and legacy attestation into the same genuine key', async () => {
    const h = await fixture();
    const registration = registrationInput(
      h.credentialId,
      h.rpHash,
      h.publicKey,
    );
    expect(
      storedCredentialPublicKey({
        public_key: bytesBase64Url(h.publicKey),
        public_key_format: 'cose_v1',
      }),
    ).toEqual(h.publicKey);
    expect(
      storedCredentialPublicKey({
        public_key: registration.attestationObject,
        public_key_format: 'legacy_attestation',
      }),
    ).toEqual(h.publicKey);
    expect(() =>
      storedCredentialPublicKey({
        public_key: registration.attestationObject,
        public_key_format: 'unknown',
      }),
    ).toThrow('Unsupported stored passkey key format');
    expect(() =>
      storedCredentialPublicKey({
        public_key: 'AA',
        public_key_format: 'legacy_attestation',
      }),
    ).toThrow();
  });

  it('distinguishes unequal decoded handles including length differences', () => {
    expect(safeEqualBase64Url('YWJj', 'YWJj')).toBe(true);
    expect(safeEqualBase64Url('YWJj', 'YWJk')).toBe(false);
    expect(safeEqualBase64Url('YWI', 'YWJj')).toBe(false);
  });

  it('cleans stored labels without stripping non-Latin names', () => {
    expect(stableCredentialLabel(' \u0000مفتاح\u007f ')).toBe('مفتاح');
    expect(stableCredentialLabel(' \u0000\u007f ')).toBe('Passkey');
    expect(stableCredentialLabel()).toBe('Passkey');
    expect(stableCredentialLabel('x'.repeat(101))).toBe('x'.repeat(100));
  });

  it('domain-separates sensitive identifiers and refuses missing key material', () => {
    const previous = process.env.ENCRYPTION_KEY;
    try {
      process.env.ENCRYPTION_KEY = 'test-only-identifier-key';
      const one = sensitiveIdentifierDigest('identifier', 'user@example.test');
      expect(one).toMatch(/^[a-f0-9]{64}$/);
      expect(one).not.toContain('user@example.test');
      expect(sensitiveIdentifierDigest('identifier', 'user@example.test')).toBe(
        one,
      );
      expect(
        sensitiveIdentifierDigest('network', 'user@example.test'),
      ).not.toBe(one);
      expect(
        sensitiveIdentifierDigest('identifier', 'other@example.test'),
      ).not.toBe(one);
      delete process.env.ENCRYPTION_KEY;
      expect(() =>
        sensitiveIdentifierDigest('identifier', 'user@example.test'),
      ).toThrow('Passkey identifier key is unavailable');
    } finally {
      if (previous === undefined) delete process.env.ENCRYPTION_KEY;
      else process.env.ENCRYPTION_KEY = previous;
    }
  });

  it('binds the exact operation and emits only a short one-way audit fingerprint', async () => {
    const h = await fixture();
    const input = registrationInput(h.credentialId, h.rpHash, h.publicKey);
    const digest = passkeyOperationDigest('registration', input);
    expect(passkeyOperationDigest('registration', { ...input })).toBe(digest);
    expect(passkeyOperationDigest('authentication', input)).not.toBe(digest);
    expect(
      passkeyOperationDigest('registration', {
        ...input,
        ceremonyId: 'different',
      }),
    ).not.toBe(digest);
    expect(passkeyAuditFingerprint(input.credentialId)).toMatch(
      /^[a-f0-9]{16}$/,
    );
    expect(passkeyAuditFingerprint(input.credentialId)).toBe(
      passkeyAuditFingerprint(input.credentialId),
    );
    expect(passkeyAuditFingerprint('different')).not.toBe(
      passkeyAuditFingerprint(input.credentialId),
    );
  });
});
