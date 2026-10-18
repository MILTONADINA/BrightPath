import { createHash } from 'crypto';

/** Produce the non-reversible suffix used for anonymized subject fields. */
export function gdprErasureToken(userId: string, nowMs = Date.now()): string {
  return createHash('sha256')
    .update(userId + nowMs)
    .digest('hex')
    .slice(0, 12);
}
