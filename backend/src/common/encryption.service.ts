import { Injectable } from '@nestjs/common';
import {
  createHash,
  pbkdf2Sync,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from 'crypto';
import { DecryptionFailedError, type FieldKeyring } from './field-envelope.helper';
import { encryptedSearchIndex } from './encrypted-search-guard';
import type { SearchMode } from './graph-security-keys-supply-chain-policy-helper';

/**
 * AES-256-GCM Encryption Service for sensitive data at rest.
 * Used for medical records and other PII fields.
 *
 * Ciphertext format: base64(IV + authTag + encrypted)
 *   - IV: 16 bytes
 *   - Auth Tag: 16 bytes
 *   - Encrypted: variable length
 *
 * Key derivation upgraded from SHA-256 to PBKDF2 (OWASP A02).
 * Decrypt falls back to legacy SHA-256 key for data encrypted before the upgrade.
 * All new encryptions use the PBKDF2-derived key.
 */
@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;
  private readonly legacyKey: Buffer;

  constructor() {
    const envKey = process.env.ENCRYPTION_KEY;
    if (!envKey || envKey.length < 32) {
      throw new Error('ENCRYPTION_KEY must be at least 32 characters');
    }
    // New: PBKDF2 with 100,000 iterations (OWASP A02)
    this.key = pbkdf2Sync(
      envKey,
      'brightpath-aes256-salt',
      100000,
      32,
      'sha256',
    );
    // Legacy: SHA-256 hash (for decrypting data encrypted before the upgrade)
    this.legacyKey = createHash('sha256').update(envKey).digest();
  }

  /**
   * Encrypt plaintext using AES-256-GCM with a random IV.
   * Always uses the PBKDF2-derived key.
   */
  encrypt(plaintext: string): string {
    const iv = randomBytes(16);
    const cipher = createCipheriv(this.algorithm, this.key, iv, {
      authTagLength: 16,
    });
    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    // Pack: IV (16) + authTag (16) + ciphertext
    const combined = Buffer.concat([iv, authTag, encrypted]);
    return combined.toString('base64');
  }

  /**
   * Decrypt a base64-encoded ciphertext.
   * Tries the PBKDF2 key first, falls back to legacy SHA-256 key.
   */
  decrypt(ciphertext: string): string {
    const combined = Buffer.from(ciphertext, 'base64');
    const iv = combined.subarray(0, 16);
    const authTag = combined.subarray(16, 32);
    const encrypted = combined.subarray(32);

    // Try new key first
    try {
      const decipher = createDecipheriv(this.algorithm, this.key, iv, {
        authTagLength: 16,
      });
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      // Fall back to legacy key for data encrypted before the PBKDF2 upgrade
      try {
        const decipher = createDecipheriv(this.algorithm, this.legacyKey, iv, {
          authTagLength: 16,
        });
        decipher.setAuthTag(authTag);
        const decrypted = Buffer.concat([
          decipher.update(encrypted),
          decipher.final(),
        ]);
        return decrypted.toString('utf8');
      } catch {
        // FR-004: typed, detail-free failure; never the stored bytes.
        throw new DecryptionFailedError('FIELD_ENCRYPTION');
      }
    }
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
