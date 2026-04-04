import { Injectable, Global } from '@nestjs/common';
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'crypto';

/**
 * AES-256-GCM Encryption Service for sensitive data at rest.
 * Used for medical records and other PII fields.
 *
 * Ciphertext format: base64(IV + authTag + encrypted)
 *   - IV: 16 bytes
 *   - Auth Tag: 16 bytes
 *   - Encrypted: variable length
 */
@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor() {
    const envKey = process.env.ENCRYPTION_KEY;
    if (!envKey || envKey.length < 32) {
      throw new Error('ENCRYPTION_KEY must be at least 32 characters');
    }
    this.key = createHash('sha256').update(envKey).digest();
  }

  /**
   * Encrypt plaintext using AES-256-GCM with a random IV.
   * Returns a base64-encoded string containing IV + authTag + ciphertext.
   */
  encrypt(plaintext: string): string {
    const iv = randomBytes(16);
    const cipher = createCipheriv(this.algorithm, this.key, iv, { authTagLength: 16 });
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
   * Decrypt a base64-encoded ciphertext produced by encrypt().
   */
  decrypt(ciphertext: string): string {
    const combined = Buffer.from(ciphertext, 'base64');
    const iv = combined.subarray(0, 16);
    const authTag = combined.subarray(16, 32);
    const encrypted = combined.subarray(32);

    const decipher = createDecipheriv(this.algorithm, this.key, iv, { authTagLength: 16 });
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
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
}
