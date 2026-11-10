import { createHash } from 'node:crypto';
import { ConflictException } from '@nestjs/common';

/** Deterministic JSON: sorted keys, undefined dropped. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value instanceof Date) return value.toISOString();
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const child = (value as Record<string, unknown>)[key];
      if (child !== undefined) out[key] = canonical(child);
    }
    return out;
  }
  return value;
}

/**
 * SC-004: digest of the effect-defining request (operation, target and body
 * minus the intent id itself) so a replay is recognised byte-for-byte.
 */
export function tvetCompetencyRequestDigest(
  operation: string,
  target: Record<string, string | null>,
  body: object,
): string {
  const { intent_id: _ignored, ...rest } = body as Record<string, unknown>;
  void _ignored;
  const payload = JSON.stringify(canonical({ operation, target, body: rest }));
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

/**
 * Replay rule shared by every feature-91 mutation: a stored record with the
 * same digest is returned as-is (no new effect); the same intent bound to a
 * different request is refused with the platform idempotency code.
 */
export function resolveTvetCompetencyReplay<T extends { request_digest: string }>(
  stored: T | null,
  digest: string,
): T | null {
  if (!stored) return null;
  if (stored.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  return stored;
}
