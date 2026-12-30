import {
  DecryptionFailedError,
  FieldKeyring,
  blindIndex,
} from './field-envelope.helper';

const A = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const B = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

const ring = (
  versions: ConstructorParameters<typeof FieldKeyring>[0]['versions'],
) => new FieldKeyring({ purpose: 'FIELD_ENCRYPTION', versions });

describe('FieldKeyring (feature 80)', () => {
  it('FR-003 ciphertext carries algorithm and key id and the active version encrypts', () => {
    const k = ring([{ key_id: 'k1', state: 'ACTIVE', secret: A }]);
    const ct = k.encrypt('secret value');
    expect(ct.startsWith('bp1.A256GCM.k1.')).toBe(true);
    expect(k.decrypt(ct)).toBe('secret value');
    expect(k.encrypt('secret value')).not.toBe(ct);
  });

  it('FR-003 every retained version decrypts after rotation; RETIRED does not', () => {
    const old = ring([{ key_id: 'k1', state: 'ACTIVE', secret: A }]).encrypt(
      'v',
    );
    const rotated = ring([
      { key_id: 'k1', state: 'DECRYPT_ONLY', secret: A },
      { key_id: 'k2', state: 'ACTIVE', secret: B },
    ]);
    expect(rotated.decrypt(old)).toBe('v');
    const retired = ring([
      { key_id: 'k1', state: 'RETIRED', secret: A },
      { key_id: 'k2', state: 'ACTIVE', secret: B },
    ]);
    expect(() => retired.decrypt(old)).toThrow(DecryptionFailedError);
  });

  it('FR-004 tampered, legacy and unknown-key input fail closed with a typed, detail-free error', () => {
    const k = ring([{ key_id: 'k1', state: 'ACTIVE', secret: A }]);
    const ct = k.encrypt('v');
    const tampered = `${ct.slice(0, -2)}${ct.endsWith('AA') ? 'BB' : 'AA'}`;
    for (const bad of [
      tampered,
      'plain legacy text',
      'bp1.A256GCM.k9.AAAA',
      'bp1.bad',
    ]) {
      try {
        k.decrypt(bad);
        throw new Error('decrypt returned');
      } catch (e) {
        expect(e).toBeInstanceOf(DecryptionFailedError);
        expect((e as DecryptionFailedError).code).toBe('DECRYPTION_FAILED');
        expect((e as Error).message).toBe('DECRYPTION_FAILED');
      }
    }
  });

  it('FR-005 the same root under two purposes yields unrelated keys', () => {
    const field = ring([{ key_id: 'k1', state: 'ACTIVE', secret: A }]);
    const cursor = new FieldKeyring({
      purpose: 'CURSOR_SIGNING',
      versions: [{ key_id: 'k1', state: 'ACTIVE', secret: A }],
    });
    expect(() => cursor.decrypt(field.encrypt('v'))).toThrow(
      DecryptionFailedError,
    );
  });

  it('FR-006 blind index needs the BLIND_INDEX keyring and is domain-separated', () => {
    const field = ring([{ key_id: 'k1', state: 'ACTIVE', secret: A }]);
    expect(() => blindIndex(field, 'X', 'v')).toThrow();
    const bi = new FieldKeyring({
      purpose: 'BLIND_INDEX',
      versions: [{ key_id: 'b1', state: 'ACTIVE', secret: B }],
    });
    expect(blindIndex(bi, 'PHONE', '+254700000000')).toMatch(/^b1\./);
    expect(blindIndex(bi, 'PHONE', 'x')).not.toBe(blindIndex(bi, 'EMAIL', 'x'));
  });

  it('US-80.1 a keyring without exactly one ACTIVE version or with a short root is refused', () => {
    expect(() =>
      ring([{ key_id: 'k1', state: 'DECRYPT_ONLY', secret: A }]),
    ).toThrow();
    expect(() =>
      ring([{ key_id: 'k1', state: 'ACTIVE', secret: 'short' }]),
    ).toThrow();
  });
});
