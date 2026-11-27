/**
 * Feature 80 FR-003 / US-80.1: the stored-field codec behind EncryptionService.
 *
 * Read path (always on):
 * - `bp1.A256GCM.<key_id>.<payload>` envelopes are decrypted by the
 *   FIELD_ENCRYPTION FieldKeyring: the key is selected by the envelope's key
 *   id, any retained (ACTIVE or DECRYPT_ONLY) version decrypts, and an
 *   unknown, retired, missing or malformed version fails closed with the
 *   typed DecryptionFailedError (never the stored bytes).
 * - Legacy unversioned `base64(IV16 | tag16 | ct)` values are decrypted with
 *   the PBKDF2-derived key, then the pre-upgrade SHA-256 key. This is a
 *   read-only migration path; nothing here can write it except the legacy
 *   writer below, which exists only while the envelope write is disabled.
 *
 * Write path:
 * - FIELD_ENVELOPE_WRITE_ENABLED is false because non-backend readers decode
 *   EncryptionService ciphertext in the legacy format (Edge functions
 *   `_shared/gateway-settings-crypto.ts` and the backend-compatible writer in
 *   `store-integration-credentials/backend-encryption.ts`). Switching the
 *   write format before those readers accept the envelope would make stored
 *   gateway credentials unreadable to them (open question FR-003).
 *
 * No rotation or re-encryption write path exists here: the ENCRYPTION_KEY
 * rotation ceremony is OPEN under OPS-KEYS-001-CUSTODY and backfill is not
 * done. Nothing here reads process.env, logs, or returns a key.
 */
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  pbkdf2Sync,
  randomBytes,
} from 'node:crypto';
import {
  DecryptionFailedError,
  FieldKeyring,
  type KeyringVersion,
} from './field-envelope.helper';
import { parseEnvelope } from './graph-security-keys-supply-chain-policy-helper';

/** Disabled until every non-backend reader accepts the `bp1` envelope. */
export const FIELD_ENVELOPE_WRITE_ENABLED = false;

/** The single ACTIVE FIELD_ENCRYPTION version rooted in ENCRYPTION_KEY. */
export const FIELD_ENCRYPTION_ACTIVE_KEY_ID = 'v1';

const LEGACY_ALGORITHM = 'aes-256-gcm';
const LEGACY_IV_BYTES = 16;
const LEGACY_TAG_BYTES = 16;
const LEGACY_PBKDF2_SALT = 'brightpath-aes256-salt';
const LEGACY_PBKDF2_ITERATIONS = 100000;

export interface LegacyFieldKeys {
  /** PBKDF2-SHA256 key used by the unversioned writer. */
  pbkdf2: Buffer;
  /** Pre-upgrade SHA-256 key; read-only. */
  sha256: Buffer;
}

/** FIELD_ENCRYPTION keyring with ENCRYPTION_KEY as the only ACTIVE version. */
export function buildFieldEncryptionKeyring(
  encryptionKey: string,
): FieldKeyring {
  const versions: KeyringVersion[] = [
    {
      key_id: FIELD_ENCRYPTION_ACTIVE_KEY_ID,
      state: 'ACTIVE',
      secret: encryptionKey,
    },
  ];
  return new FieldKeyring({ purpose: 'FIELD_ENCRYPTION', versions });
}

export function deriveLegacyFieldKeys(encryptionKey: string): LegacyFieldKeys {
  return {
    pbkdf2: pbkdf2Sync(
      encryptionKey,
      LEGACY_PBKDF2_SALT,
      LEGACY_PBKDF2_ITERATIONS,
      32,
      'sha256',
    ),
    sha256: createHash('sha256').update(encryptionKey).digest(),
  };
}

/** Legacy unversioned writer; used only while the envelope write is disabled. */
function encryptLegacy(plaintext: string, key: Buffer): string {
  const iv = randomBytes(LEGACY_IV_BYTES);
  const cipher = createCipheriv(LEGACY_ALGORITHM, key, iv, {
    authTagLength: LEGACY_TAG_BYTES,
  });
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64');
}

function tryLegacyKey(combined: Buffer, key: Buffer): string | null {
  try {
    const decipher = createDecipheriv(
      LEGACY_ALGORITHM,
      key,
      combined.subarray(0, LEGACY_IV_BYTES),
      { authTagLength: LEGACY_TAG_BYTES },
    );
    decipher.setAuthTag(
      combined.subarray(LEGACY_IV_BYTES, LEGACY_IV_BYTES + LEGACY_TAG_BYTES),
    );
    return Buffer.concat([
      decipher.update(combined.subarray(LEGACY_IV_BYTES + LEGACY_TAG_BYTES)),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}

/** Read-only legacy decode: PBKDF2 key, then the SHA-256 key, else typed failure. */
function decryptLegacy(stored: string, keys: LegacyFieldKeys): string {
  const combined = Buffer.from(stored, 'base64');
  if (combined.length < LEGACY_IV_BYTES + LEGACY_TAG_BYTES)
    throw new DecryptionFailedError('FIELD_ENCRYPTION');
  const value =
    tryLegacyKey(combined, keys.pbkdf2) ?? tryLegacyKey(combined, keys.sha256);
  if (value === null) throw new DecryptionFailedError('FIELD_ENCRYPTION');
  return value;
}

/**
 * Encode a new stored value. With `envelopeEnabled` the output is the
 * versioned `bp1.A256GCM.<key_id>.…` envelope under the keyring's ACTIVE
 * version; otherwise the legacy unversioned format (see module header).
 */
export function encodeStoredField(
  plaintext: string,
  keyring: FieldKeyring,
  legacy: LegacyFieldKeys,
  envelopeEnabled: boolean = FIELD_ENVELOPE_WRITE_ENABLED,
): string {
  if (envelopeEnabled) return keyring.encrypt(plaintext);
  return encryptLegacy(plaintext, legacy.pbkdf2);
}

/** Decode a stored value in either format; fails closed with DecryptionFailedError. */
export function decodeStoredField(
  stored: string,
  keyring: FieldKeyring,
  legacy: LegacyFieldKeys,
): string {
  const parsed = parseEnvelope(stored);
  if (parsed.kind === 'ENVELOPE') return keyring.decrypt(stored);
  if (parsed.kind === 'MALFORMED')
    throw new DecryptionFailedError('FIELD_ENCRYPTION');
  return decryptLegacy(stored, legacy);
}
