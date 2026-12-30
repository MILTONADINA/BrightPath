import { Inject, Injectable, Optional } from '@nestjs/common';
import type { FieldKeyring } from './field-envelope.helper';
import {
  buildFieldEncryptionKeyring,
  decodeStoredField,
  deriveLegacyFieldKeys,
  encodeStoredField,
  type LegacyFieldKeys,
} from './encryption-envelope-codec.helper';
import { encryptedSearchIndex } from './encrypted-search-guard';
import type { SearchMode } from './graph-security-keys-supply-chain-policy-helper';
import { validatedSecret } from '../config/validated-secrets';

/** Optional DI token for a pre-built FIELD_ENCRYPTION keyring (tests, future rotation ADR). */
export const FIELD_ENCRYPTION_KEYRING = Symbol('FIELD_ENCRYPTION_KEYRING');

/**
 * AES-256-GCM Encryption Service for sensitive data at rest (FR-003, US-80.1).
 * Used for medical records and other PII fields.
 *
 * Decrypt accepts the versioned `bp1.A256GCM.<key_id>.<payload>` envelope
 * through the FIELD_ENCRYPTION FieldKeyring (key chosen by key id; unknown or
 * retired versions fail closed with DecryptionFailedError) and, read-only,
 * the legacy unversioned base64(IV16 + tag16 + ct) format (PBKDF2 key, then
 * the pre-upgrade SHA-256 key).
 *
 * Encrypt writes the format chosen by FIELD_ENVELOPE_WRITE_ENABLED in the
 * codec helper; it stays legacy while Edge readers decode it. There is no
 * rotation or re-encryption path (OPS-KEYS-001-CUSTODY is open).
 *
 * FR-020: the root secret comes from validated-secrets.ts, never process.env.
 */
@Injectable()
export class EncryptionService {
  private readonly keyring: FieldKeyring;
  private readonly legacy: LegacyFieldKeys;

  constructor(
    @Optional()
    @Inject(FIELD_ENCRYPTION_KEYRING)
    keyring?: FieldKeyring,
  ) {
    const envKey = readEncryptionKey();
    if (!envKey || envKey.length < 32) {
      throw new Error('ENCRYPTION_KEY must be at least 32 characters');
    }
    if (keyring && keyring.purpose !== 'FIELD_ENCRYPTION')
      throw new Error(
        'EncryptionService requires the FIELD_ENCRYPTION keyring',
      );
    this.keyring = keyring ?? buildFieldEncryptionKeyring(envKey);
    this.legacy = deriveLegacyFieldKeys(envKey);
  }

  /** Encrypt plaintext with AES-256-GCM and a random IV. */
  encrypt(plaintext: string): string {
    return encodeStoredField(plaintext, this.keyring, this.legacy);
  }

  /**
   * Decrypt a stored value in either format. FR-004: typed, detail-free
   * DecryptionFailedError; never the stored bytes.
   */
  decrypt(ciphertext: string): string {
    return decodeStoredField(ciphertext, this.keyring, this.legacy);
  }

  /**
   * Encrypt a value if it is non-null/non-empty; return null otherwise.
   */
  encryptIfPresent(value: string | null | undefined): string | null {
    if (value === null || value === undefined || value === '') return null;
    return this.encrypt(value);
  }

  /**
   * Decrypt a value if it is non-null/non-empty; return null otherwise.
   */
  decryptIfPresent(value: string | null | undefined): string | null {
    if (value === null || value === undefined || value === '') return null;
    return this.decrypt(value);
  }

  /**
   * FR-006: the single entry point for searching an encrypted data class.
   * Returns the blind-index value to compare (never plaintext) or throws
   * SECURITY_ENCRYPTED_SEARCH_REFUSED. Today every registered class has no
   * blind-index design, so every call is refused. No live call site searched
   * ciphertext when this was added; every future search must come here.
   */
  searchEncryptedField(
    dataClass: string,
    mode: SearchMode,
    normalised: string,
    blindIndexKeyring: FieldKeyring | null = null,
  ): string {
    return encryptedSearchIndex({
      dataClass,
      mode,
      normalised,
      keyring: blindIndexKeyring,
    });
  }
}

/** Validated ENCRYPTION_KEY, or undefined so the constructor names the rule. */
function readEncryptionKey(): string | undefined {
  try {
    return validatedSecret('ENCRYPTION_KEY');
  } catch {
    return undefined;
  }
}
