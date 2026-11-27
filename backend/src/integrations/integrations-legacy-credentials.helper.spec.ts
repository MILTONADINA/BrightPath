import { BadRequestException } from '@nestjs/common';
import { createCipheriv, createHash, pbkdf2Sync } from 'crypto';
import {
  decryptLegacyIntegrationCredential,
  normalizeIntegrationCredentials,
} from './integrations-legacy-credentials.helper';

// Read-only decoder for integration_settings.config_encrypted rows written by
// the retired colon-hex writer. A tenant's live SMTP / SMS secret is on the
// other side of this function, so the two shapes it must still decode
// (aes-256-gcm `iv:tag:body`, aes-256-cbc `iv:body`) are asserted against the
// exact plaintext, and every malformed shape must surface as a 400 rather than
// an opaque crypto crash or a partially authenticated secret.
describe('decryptLegacyIntegrationCredential', () => {
  const rawKey = 'abcdefghijklmnopqrstuvwxyz012345';
  // Fixed IV: the decoder is deterministic, so the spec must be too.
  const iv = Buffer.from('000102030405060708090a0b0c0d0e0f', 'hex');
  const ivHex = iv.toString('hex');

  const gcmKey = (): Buffer =>
    pbkdf2Sync(rawKey, 'brightpath-aes256-salt', 100000, 32, 'sha256');
  const cbcKey = (): Buffer =>
    Buffer.from(
      createHash('sha256').update(rawKey).digest('hex').substring(0, 32),
    );

  /** The oldest writer: `iv:body`, aes-256-cbc, sha256-hex-prefix key. */
  const encodeCbc = (plaintext: string): string => {
    const cipher = createCipheriv('aes-256-cbc', cbcKey(), iv);
    const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    return `${ivHex}:${body.toString('hex')}`;
  };

  it('decodes the two-segment aes-256-cbc row so the oldest secrets are not lost', () => {
    const stored = JSON.stringify({
      smtp_host: 'smtp.legacy.test',
      smtp_password: 'cbc-secret-tag',
      smtp_port: 587,
    });

    const plaintext = decryptLegacyIntegrationCredential(
      encodeCbc(stored),
      rawKey,
    );

    expect(plaintext).toBe(stored);
    expect(JSON.parse(plaintext)).toMatchObject({
      smtp_host: 'smtp.legacy.test',
      smtp_password: 'cbc-secret-tag',
    });
  });

  it('decodes the three-segment aes-256-gcm row', () => {
    const stored = JSON.stringify({ api_key: 'gcm-secret-tag' });
    const cipher = createCipheriv('aes-256-gcm', gcmKey(), iv);
    const body = Buffer.concat([cipher.update(stored), cipher.final()]);
    const framed = `${ivHex}:${cipher.getAuthTag().toString('hex')}:${body.toString('hex')}`;

    expect(decryptLegacyIntegrationCredential(framed, rawKey)).toBe(stored);
  });

  it('refuses a tampered aes-256-gcm body instead of returning partial plaintext', () => {
    const stored = JSON.stringify({ api_key: 'gcm-secret-tag' });
    const cipher = createCipheriv('aes-256-gcm', gcmKey(), iv);
    const body = Buffer.concat([cipher.update(stored), cipher.final()]);
    const tag = cipher.getAuthTag();
    const tampered = Buffer.from(body);
    tampered[0] = tampered[0] ^ 0xff;
    const framed = `${ivHex}:${tag.toString('hex')}:${tampered.toString('hex')}`;

    expect(() => decryptLegacyIntegrationCredential(framed, rawKey)).toThrow();
  });

  it('rejects a leading empty IV segment with a 400, not a crypto crash', () => {
    expect(() =>
      decryptLegacyIntegrationCredential(':aabbccdd', rawKey),
    ).toThrow(BadRequestException);
    expect(() =>
      decryptLegacyIntegrationCredential(':aabbccdd', rawKey),
    ).toThrow('Invalid encrypted text format');
  });

  it('rejects a truncated IV with a 400 rather than reaching createDecipheriv', () => {
    // 2-byte IV: createDecipheriv would raise an opaque crypto error (500).
    expect(() =>
      decryptLegacyIntegrationCredential('0011:aabb:ccdd', rawKey),
    ).toThrow(BadRequestException);
  });

  it('rejects a canonical (non-hex) ciphertext with a 400', () => {
    // The canonical writer frames in base64, which yields an empty hex IV.
    expect(() =>
      decryptLegacyIntegrationCredential('Y2Fub25pY2FsLXBheWxvYWQ:x', rawKey),
    ).toThrow(BadRequestException);
  });

  it('rejects a wrong-length GCM auth tag with a 400 rather than a crypto crash', () => {
    // 8-byte tag against authTagLength: 16 — must be caught before setAuthTag.
    const framed = `${ivHex}:${'00'.repeat(8)}:aabbccdd`;

    expect(() => decryptLegacyIntegrationCredential(framed, rawKey)).toThrow(
      BadRequestException,
    );
  });

  it('rejects a ciphertext with no body segment at all with a 400', () => {
    // Valid 16-byte IV but nothing after it: neither legacy shape applies.
    expect(() => decryptLegacyIntegrationCredential(ivHex, rawKey)).toThrow(
      BadRequestException,
    );
  });

  it('rejects an over-segmented ciphertext with a 400', () => {
    const framed = `${ivHex}:${'00'.repeat(16)}:aabbccdd:eeff`;

    expect(() => decryptLegacyIntegrationCredential(framed, rawKey)).toThrow(
      BadRequestException,
    );
  });
});

describe('normalizeIntegrationCredentials', () => {
  it('canonicalises email keys and prefers the snake_case value over its camelCase shadow', () => {
    const normalized = normalizeIntegrationCredentials('email', {
      smtp_host: 'canonical.tag.test',
      smtpHost: 'stale.tag.test',
      smtp_password: 'canonical-secret-tag',
      smtpPassword: 'stale-secret-tag',
      smtp_port: 587,
      from_email: 'from@tag.test',
      use_tls: true,
    });

    expect(normalized.smtp_host).toBe('canonical.tag.test');
    expect(normalized.smtp_password).toBe('canonical-secret-tag');
    expect(normalized).not.toHaveProperty('smtpHost');
    expect(normalized).not.toHaveProperty('smtpPassword');
  });

  it('falls back to the camelCase value when the snake_case key is absent or null', () => {
    const normalized = normalizeIntegrationCredentials('email', {
      smtp_host: null,
      smtpHost: 'camel.tag.test',
      smtpUsername: 'camel-user-tag',
      useSsl: true,
    });

    expect(normalized.smtp_host).toBe('camel.tag.test');
    expect(normalized.smtp_username).toBe('camel-user-tag');
    expect(normalized.use_ssl).toBe(true);
    // Absent under both spellings stays undefined rather than becoming null.
    expect(normalized.from_name).toBeUndefined();
  });

  it('emits every canonical email key so a partial payload cannot leave a stale field behind', () => {
    const normalized = normalizeIntegrationCredentials('email', {
      smtpHost: 'only.tag.test',
    });

    expect(Object.keys(normalized).sort()).toEqual([
      'from_email',
      'from_name',
      'smtp_host',
      'smtp_password',
      'smtp_port',
      'smtp_username',
      'use_ssl',
      'use_tls',
    ]);
  });

  it('passes a non-email integration through as a copy, not the caller object', () => {
    const credentials: Record<string, unknown> = {
      apiKey: 'sms-key-tag',
      username: 'sandbox',
    };

    const normalized = normalizeIntegrationCredentials('sms', credentials);

    expect(normalized).toEqual({
      apiKey: 'sms-key-tag',
      username: 'sandbox',
    });
    expect(normalized).not.toBe(credentials);
    normalized.apiKey = 'mutated';
    expect(credentials.apiKey).toBe('sms-key-tag');
  });
});
