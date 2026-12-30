import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';

const CURSOR_VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const CURSOR_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
const AAD = Buffer.from('brightpath:event-feed-cursor:v1', 'utf8');
const GCM = { authTagLength: TAG_BYTES } as const;

interface CursorEnvelope {
  v: 1;
  t: string;
  u: string;
  c: string;
  i: number;
}

export interface DecodedEventCursor {
  cursor: bigint;
  issuedAtMs: number;
}

/** Cross-instance opaque, authenticated cursor codec (ADR-003). */
@Injectable()
export class EventFeedCursorService {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const secret = config.get<string>('SUPABASE_JWT_SECRET');
    if (!secret) throw new Error('SUPABASE_JWT_SECRET is required for cursors');
    this.key = createHash('sha256')
      .update('brightpath:event-feed-cursor:key:v1\0', 'utf8')
      .update(secret, 'utf8')
      .digest();
  }

  encode(tenantId: string, userId: string, cursor: bigint, now = Date.now()) {
    const envelope: CursorEnvelope = {
      v: CURSOR_VERSION,
      t: tenantId,
      u: userId,
      c: cursor.toString(10),
      i: now,
    };
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv, GCM);
    cipher.setAAD(AAD);
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(envelope), 'utf8'),
      cipher.final(),
    ]);
    return Buffer.concat([
      Buffer.from([CURSOR_VERSION]),
      iv,
      cipher.getAuthTag(),
      ciphertext,
    ]).toString('base64url');
  }

  decode(
    token: string,
    tenantId: string,
    userId: string,
    now = Date.now(),
  ): DecodedEventCursor | null {
    try {
      const bytes = Buffer.from(token, 'base64url');
      if (bytes.length <= 1 + IV_BYTES + TAG_BYTES) return null;
      if (bytes[0] !== CURSOR_VERSION) return null;
      const iv = bytes.subarray(1, 1 + IV_BYTES);
      const tag = bytes.subarray(1 + IV_BYTES, 1 + IV_BYTES + TAG_BYTES);
      const ciphertext = bytes.subarray(1 + IV_BYTES + TAG_BYTES);
      if (tag.length !== TAG_BYTES) return null;
      const decipher = createDecipheriv('aes-256-gcm', this.key, iv, GCM);
      decipher.setAAD(AAD);
      decipher.setAuthTag(tag);
      const parsed = JSON.parse(
        Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
          'utf8',
        ),
      ) as Partial<CursorEnvelope>;
      if (
        parsed.v !== CURSOR_VERSION ||
        parsed.t !== tenantId ||
        parsed.u !== userId ||
        typeof parsed.c !== 'string' ||
        !/^\d+$/.test(parsed.c) ||
        typeof parsed.i !== 'number' ||
        !Number.isFinite(parsed.i) ||
        parsed.i > now + MAX_FUTURE_SKEW_MS ||
        now - parsed.i > CURSOR_RETENTION_MS
      ) {
        return null;
      }
      const cursor = BigInt(parsed.c);
      return cursor >= 0n ? { cursor, issuedAtMs: parsed.i } : null;
    } catch {
      return null;
    }
  }
}
