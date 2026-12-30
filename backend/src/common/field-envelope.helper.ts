/**
 * Feature 80 versioned field-encryption envelope (FR-001, FR-003, FR-005,
 * FR-006; migration step 2, flag `encryption.envelope_v2`).
 *
 * - AES-256-GCM through node:crypto (a maintained library; no hand-rolled
 *   primitive). Per-version keys are derived with HKDF-SHA256 bound to the
 *   purpose and key id, so one root never serves two purposes.
 * - Ciphertext is `bp1.A256GCM.<key_id>.<base64url(iv|tag|ct)>`: the active
 *   version encrypts, every retained version decrypts, and an unknown or
 *   retired key id fails closed with the typed DecryptionFailedError.
 * - The blind index is an HMAC under its own BLIND_INDEX keyring.
 *
 * Key material arrives from the validated configuration; nothing here reads
 * process.env, logs, or returns a key.
 */
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
} from 'node:crypto';
import {
  canDecryptWith,
  formatEnvelope,
  parseEnvelope,
  type KeyPurpose,
  type KeyState,
} from './graph-security-keys-supply-chain-policy-helper';

const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Typed, detail-free decryption failure (FR-004, code DECRYPTION_FAILED). */
export class DecryptionFailedError extends Error {
  readonly code = 'DECRYPTION_FAILED' as const;
  constructor(readonly purpose: KeyPurpose) {
    super('DECRYPTION_FAILED');
    this.name = 'DecryptionFailedError';
  }
}

export interface KeyringVersion {
  key_id: string;
  state: KeyState;
  /** Root secret for this version; never persisted or logged. */
  secret: string;
}

export interface KeyringConfig {
  purpose: KeyPurpose;
  versions: KeyringVersion[];
}

export class FieldKeyring {
  readonly #purpose: KeyPurpose;
  readonly #keys = new Map<string, { state: KeyState; key: Buffer }>();
  readonly #activeId: string;

  constructor(config: KeyringConfig) {
    this.#purpose = config.purpose;
    const active = config.versions.filter((v) => v.state === 'ACTIVE');
    if (active.length !== 1)
      throw new Error(
        `keyring ${config.purpose} needs exactly one ACTIVE version`,
      );
    for (const v of config.versions) {
      if (!v.secret || v.secret.length < 32)
        throw new Error(
          `keyring ${config.purpose} version ${v.key_id} is too short`,
        );
      const key = Buffer.from(
        hkdfSync(
          'sha256',
          v.secret,
          `brightpath/${config.purpose}`,
          v.key_id,
          32,
        ),
      );
      this.#keys.set(v.key_id, { state: v.state, key });
    }
    this.#activeId = active[0].key_id;
  }

  get purpose(): KeyPurpose {
    return this.#purpose;
  }

  get activeKeyId(): string {
    return this.#activeId;
  }

  /** Associated data binds ciphertext to its context (e.g. tenant id). */
  encrypt(plaintext: string, aad?: string): string {
    const { key } = this.#keys.get(this.#activeId)!;
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv, {
      authTagLength: TAG_BYTES,
    });
    if (aad) cipher.setAAD(Buffer.from(aad, 'utf8'));
    const ct = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const payload = Buffer.concat([iv, cipher.getAuthTag(), ct]).toString(
      'base64url',
    );
    return formatEnvelope('A256GCM', this.#activeId, payload);
  }

  /** Throws DecryptionFailedError for legacy, malformed, unknown, retired or tampered input. */
  decrypt(stored: string, aad?: string): string {
    const parsed = parseEnvelope(stored);
    if (parsed.kind !== 'ENVELOPE')
      throw new DecryptionFailedError(this.#purpose);
    const entry = this.#keys.get(parsed.keyId);
    if (!entry || !canDecryptWith(entry.state))
      throw new DecryptionFailedError(this.#purpose);
    try {
      const raw = Buffer.from(parsed.payload, 'base64url');
      if (raw.length < IV_BYTES + TAG_BYTES) throw new Error();
      const decipher = createDecipheriv(
        'aes-256-gcm',
        entry.key,
        raw.subarray(0, IV_BYTES),
        { authTagLength: TAG_BYTES },
      );
      if (aad) decipher.setAAD(Buffer.from(aad, 'utf8'));
      decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
      return Buffer.concat([
        decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new DecryptionFailedError(this.#purpose);
    }
  }

  /** HMAC under a subkey of the active version, separated by `domain`. */
  macActive(domain: string, input: string): string {
    const { key } = this.#keys.get(this.#activeId)!;
    const sub = Buffer.from(
      hkdfSync('sha256', key, 'brightpath/mac', domain, 32),
    );
    return createHmac('sha256', sub).update(input, 'utf8').digest('base64url');
  }

  /** Key id carried by a stored envelope, or null for legacy ciphertext. */
  static keyIdOf(stored: string): string | null {
    const parsed = parseEnvelope(stored);
    return parsed.kind === 'ENVELOPE' ? parsed.keyId : null;
  }
}

/**
 * FR-006 blind index: HMAC-SHA256 under the BLIND_INDEX keyring's active
 * version, domain-separated by data class. Documented leakage (data class
 * policy): equal normalised inputs in one class share an index value.
 */
export function blindIndex(
  keyring: FieldKeyring,
  dataClass: string,
  normalised: string,
): string {
  if (keyring.purpose !== 'BLIND_INDEX')
    throw new Error('blind index requires the BLIND_INDEX keyring');
  return `${keyring.activeKeyId}.${keyring.macActive(dataClass, normalised)}`;
}
