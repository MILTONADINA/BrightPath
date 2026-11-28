import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Pull schema version; bumping it invalidates every outstanding cursor. */
export const SYNC_PULL_SCHEMA_VERSION = 1;

const PRELOAD_LABEL = 'sync-preload-cursor.v1';

/**
 * Oldest checkpoint a cursor may resume from. Older cursors cannot prove that
 * tombstones since then are still retained, so they demand a full resync.
 */
export const SYNC_PULL_CURSOR_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** What a pull cursor is bound to (FR-016). Any difference is a denial. */
export interface SyncPullBinding {
  principal: string;
  tenant: string;
  school: string;
  dataset: string;
  schemaVersion: number;
}

interface SignedPullPayload extends SyncPullBinding {
  v: 1;
  ts: string;
  i: number;
}

/**
 * Signed (HMAC-SHA256) pull cursor (FR-016, FR-017, FR-019). The token carries
 * the checkpoint and its binding in the clear but cannot be forged or moved to
 * another principal, tenant, school, dataset or schema. The key is derived from
 * the configured server secret, never a literal in source.
 */
@Injectable()
export class SyncPullCursorService {
  constructor(private readonly config: ConfigService) {}

  issue(
    binding: SyncPullBinding,
    checkpoint: string,
    now = Date.now(),
  ): string {
    const payload: SignedPullPayload = {
      v: 1,
      ...binding,
      ts: checkpoint,
      i: now,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
      'base64url',
    );
    return `${encoded}.${this.sign(encoded)}`;
  }

  /**
   * Returns the checkpoint to resume from, or null when the cursor is refused:
   * a bad signature, any binding mismatch, a malformed payload or a cursor past
   * the retention bound. The caller turns null into a full-resync instruction.
   */
  verify(
    token: string,
    expected: SyncPullBinding,
    now = Date.now(),
  ): Date | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, mac] = parts;
    if (!constantTimeEqual(mac, this.sign(encoded))) return null;

    let parsed: Partial<SignedPullPayload>;
    try {
      parsed = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as Partial<SignedPullPayload>;
    } catch {
      return null;
    }
    if (
      parsed.v !== 1 ||
      parsed.principal !== expected.principal ||
      parsed.tenant !== expected.tenant ||
      parsed.school !== expected.school ||
      parsed.dataset !== expected.dataset ||
      parsed.schemaVersion !== expected.schemaVersion ||
      typeof parsed.ts !== 'string' ||
      typeof parsed.i !== 'number' ||
      !Number.isFinite(parsed.i)
    ) {
      return null;
    }
    const since = new Date(parsed.ts);
    if (Number.isNaN(since.getTime())) return null;
    if (now - parsed.i > SYNC_PULL_CURSOR_MAX_AGE_MS) return null;
    return since;
  }

  /**
   * The school a cursor was minted for, but only when its signature is valid.
   * Lets the caller tell "minted for another school" (a partition denial)
   * apart from "forged or malformed" (a full-resync instruction) without
   * trusting an unsigned payload.
   */
  signedSchool(token: string): string | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, mac] = parts;
    if (!constantTimeEqual(mac, this.sign(encoded))) return null;
    try {
      const parsed = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as Partial<SignedPullPayload>;
      return typeof parsed.school === 'string' ? parsed.school : null;
    } catch {
      return null;
    }
  }

  /**
   * Signed keyset position for a named preload dataset (US-57.1): the same
   * HMAC key and the same principal/tenant/school/dataset/schema binding as a
   * pull cursor, under its own label so neither token verifies as the other.
   */
  issuePosition<T extends object>(binding: SyncPullBinding, body: T): string {
    const encoded = Buffer.from(
      JSON.stringify({ v: 1, ...binding, body }),
      'utf8',
    ).toString('base64url');
    return `${encoded}.${this.sign(encoded, PRELOAD_LABEL)}`;
  }

  /** The position body, or null on a bad signature or any binding mismatch. */
  verifyPosition<T extends object>(
    token: string,
    expected: SyncPullBinding,
  ): T | null {
    const [encoded, mac, extra] = token.split('.');
    if (!encoded || !mac || extra !== undefined) return null;
    if (!constantTimeEqual(mac, this.sign(encoded, PRELOAD_LABEL))) return null;
    try {
      const parsed: unknown = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      );
      const p: Partial<Record<keyof SyncPullBinding | 'v' | 'body', unknown>> =
        typeof parsed === 'object' && parsed !== null ? parsed : {};
      const bound =
        p.v === 1 &&
        p.principal === expected.principal &&
        p.tenant === expected.tenant &&
        p.school === expected.school &&
        p.dataset === expected.dataset &&
        p.schemaVersion === expected.schemaVersion;
      return bound && p.body && typeof p.body === 'object'
        ? (p.body as T)
        : null;
    } catch {
      return null;
    }
  }

  private sign(encoded: string, label = 'sync-pull-cursor.v1'): string {
    return createHmac('sha256', this.key())
      .update(`${label}|${encoded}`, 'utf8')
      .digest('base64url');
  }

  private key(): Buffer {
    const secret = this.config.get<string>('EVENT_FEED_CURSOR_SECRET');
    if (!secret) {
      throw new Error('EVENT_FEED_CURSOR_SECRET is required for sync cursors');
    }
    return createHash('sha256')
      .update('brightpath:sync-pull-cursor:key:v1\0', 'utf8')
      .update(secret, 'utf8')
      .digest();
  }
}

function constantTimeEqual(actual: string, expected: string): boolean {
  const a = Buffer.from(actual, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
