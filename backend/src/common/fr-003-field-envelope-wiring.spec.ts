/**
 * Feature 80 FR-003 / US-80.1: EncryptionService is wired to the versioned
 * FIELD_ENCRYPTION FieldKeyring. Algorithm and key id travel with new
 * envelope ciphertext; a retained older version still decrypts; an unknown
 * key id fails closed with DecryptionFailedError and never returns the
 * stored bytes; legacy unversioned values (an old backup restored after a
 * rotation) still decrypt through the read-only migration path.
 */
import {
  createCipheriv,
  createHash,
  pbkdf2Sync,
  randomBytes,
} from 'node:crypto';
import { EncryptionService } from './encryption.service';
import { DecryptionFailedError, FieldKeyring } from './field-envelope.helper';
import {
  FIELD_ENCRYPTION_ACTIVE_KEY_ID,
  FIELD_ENVELOPE_WRITE_ENABLED,
  buildFieldEncryptionKeyring,
  decodeStoredField,
  deriveLegacyFieldKeys,
  encodeStoredField,
} from './encryption-envelope-codec.helper';
import { parseEnvelope } from './graph-security-keys-supply-chain-policy-helper';
import { resetValidatedSecretsForTest } from '../config/validated-secrets';

const ROOT_V1 = 'fr003-root-secret-version-one-at-least-32-chars';
const ROOT_V2 = 'fr003-root-secret-version-two-at-least-32-chars';

function legacyEncrypt(plaintext: string, key: Buffer): string {
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64');
}

describe('FR-003 / US-80.1 versioned field envelope wiring', () => {
  const saved = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    resetValidatedSecretsForTest();
    process.env.ENCRYPTION_KEY = ROOT_V1;
  });

  afterAll(() => {
    process.env.ENCRYPTION_KEY = saved;
    resetValidatedSecretsForTest();
  });

  it('new envelope ciphertext carries the algorithm and the active key id', () => {
    const keyring = buildFieldEncryptionKeyring(ROOT_V1);
    const legacy = deriveLegacyFieldKeys(ROOT_V1);
    const stored = encodeStoredField('O-positive', keyring, legacy, true);
    const parsed = parseEnvelope(stored);
    expect(parsed).toMatchObject({
      kind: 'ENVELOPE',
      algorithm: 'A256GCM',
      keyId: FIELD_ENCRYPTION_ACTIVE_KEY_ID,
    });
    expect(
      stored.startsWith(`bp1.A256GCM.${FIELD_ENCRYPTION_ACTIVE_KEY_ID}.`),
    ).toBe(true);
    expect(stored).not.toContain('O-positive');
    expect(new EncryptionService().decrypt(stored)).toBe('O-positive');
  });

  it('keeps the legacy write format while non-backend readers decode it', () => {
    expect(FIELD_ENVELOPE_WRITE_ENABLED).toBe(false);
    const stored = new EncryptionService().encrypt('allergy: penicillin');
    expect(parseEnvelope(stored).kind).toBe('LEGACY');
    expect(new EncryptionService().decrypt(stored)).toBe('allergy: penicillin');
  });

  it('a retained (DECRYPT_ONLY) older version still decrypts after rotation', () => {
    const before = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'v1', state: 'ACTIVE', secret: ROOT_V1 }],
    });
    const oldValue = before.encrypt('guardian phone 0700000000');
    const rotated = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [
        { key_id: 'v1', state: 'DECRYPT_ONLY', secret: ROOT_V1 },
        { key_id: 'v2', state: 'ACTIVE', secret: ROOT_V2 },
      ],
    });
    const service = new EncryptionService(rotated);
    expect(service.decrypt(oldValue)).toBe('guardian phone 0700000000');
  });

  it('an unknown key id throws DecryptionFailedError and never returns the stored bytes', () => {
    const foreign = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'v9', state: 'ACTIVE', secret: ROOT_V2 }],
    });
    const stored = foreign.encrypt('secret diagnosis');
    const service = new EncryptionService();
    let returned: unknown = undefined;
    let error: unknown = undefined;
    try {
      returned = service.decrypt(stored);
    } catch (e) {
      error = e;
    }
    expect(returned).toBeUndefined();
    expect(error).toBeInstanceOf(DecryptionFailedError);
    expect((error as DecryptionFailedError).code).toBe('DECRYPTION_FAILED');
    expect((error as Error).message).not.toContain(stored);
  });

  it('a retired version and a malformed envelope fail closed', () => {
    const v1 = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'v1', state: 'ACTIVE', secret: ROOT_V1 }],
    });
    const stored = v1.encrypt('x');
    const retired = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [
        { key_id: 'v1', state: 'RETIRED', secret: ROOT_V1 },
        { key_id: 'v2', state: 'ACTIVE', secret: ROOT_V2 },
      ],
    });
    expect(() => new EncryptionService(retired).decrypt(stored)).toThrow(
      DecryptionFailedError,
    );
    expect(() => new EncryptionService().decrypt('bp1.A256GCM.v1')).toThrow(
      DecryptionFailedError,
    );
  });

  it('US-80.1: legacy PBKDF2 and SHA-256 values from an old backup still decrypt', () => {
    const pbkdf2Key = pbkdf2Sync(
      ROOT_V1,
      'brightpath-aes256-salt',
      100000,
      32,
      'sha256',
    );
    const sha256Key = createHash('sha256').update(ROOT_V1).digest();
    const service = new EncryptionService();
    expect(service.decrypt(legacyEncrypt('pbkdf2 era', pbkdf2Key))).toBe(
      'pbkdf2 era',
    );
    expect(service.decrypt(legacyEncrypt('sha256 era', sha256Key))).toBe(
      'sha256 era',
    );
    const keyring = buildFieldEncryptionKeyring(ROOT_V1);
    const legacy = deriveLegacyFieldKeys(ROOT_V1);
    expect(
      decodeStoredField(legacyEncrypt('codec', pbkdf2Key), keyring, legacy),
    ).toBe('codec');
  });

  it('a legacy value under a different root fails closed with the typed error', () => {
    const otherKey = createHash('sha256').update(ROOT_V2).digest();
    expect(() =>
      new EncryptionService().decrypt(legacyEncrypt('x', otherKey)),
    ).toThrow(DecryptionFailedError);
  });

  it('rejects a keyring for another purpose', () => {
    const blind = new FieldKeyring({
      purpose: 'BLIND_INDEX',
      versions: [{ key_id: 'b1', state: 'ACTIVE', secret: ROOT_V2 }],
    });
    expect(() => new EncryptionService(blind)).toThrow(
      'FIELD_ENCRYPTION keyring',
    );
  });
});
