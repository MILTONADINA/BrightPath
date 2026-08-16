import { BadRequestException } from '@nestjs/common';
import { createDecipheriv, createHash, pbkdf2Sync } from 'crypto';

/** Read-only decoder for rows written by the retired colon-hex writer. */
export function decryptLegacyIntegrationCredential(
  ciphertext: string,
  rawKey: string,
): string {
  const parts = ciphertext.split(':');
  const ivHex = parts.shift();
  if (!ivHex) throw new BadRequestException('Invalid encrypted text format');
  const iv = Buffer.from(ivHex, 'hex');
  if (iv.length !== 16) {
    throw new BadRequestException('Invalid encrypted text format');
  }
  if (parts.length === 2) {
    const tag = Buffer.from(parts[0], 'hex');
    if (tag.length !== 16) {
      throw new BadRequestException('Invalid encrypted text format');
    }
    const key = pbkdf2Sync(
      rawKey,
      'brightpath-aes256-salt',
      100000,
      32,
      'sha256',
    );
    const decipher = createDecipheriv('aes-256-gcm', key, iv, {
      authTagLength: 16,
    });
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(Buffer.from(parts[1], 'hex')),
      decipher.final(),
    ]).toString();
  }
  if (parts.length === 1) {
    const legacyKey = Buffer.from(
      createHash('sha256').update(rawKey).digest('hex').substring(0, 32),
    );
    const decipher = createDecipheriv('aes-256-cbc', legacyKey, iv);
    return Buffer.concat([
      decipher.update(Buffer.from(parts[0], 'hex')),
      decipher.final(),
    ]).toString();
  }
  throw new BadRequestException('Invalid encrypted text format');
}

export function normalizeIntegrationCredentials(
  type: string,
  credentials: Record<string, unknown>,
): Record<string, unknown> {
  if (type !== 'email') return { ...credentials };
  const pick = (snake: string, camel: string) =>
    credentials[snake] ?? credentials[camel];
  return {
    smtp_host: pick('smtp_host', 'smtpHost'),
    smtp_port: pick('smtp_port', 'smtpPort'),
    smtp_username: pick('smtp_username', 'smtpUsername'),
    smtp_password: pick('smtp_password', 'smtpPassword'),
    from_email: pick('from_email', 'fromEmail'),
    from_name: pick('from_name', 'fromName'),
    use_tls: pick('use_tls', 'useTls'),
    use_ssl: pick('use_ssl', 'useSsl'),
  };
}
