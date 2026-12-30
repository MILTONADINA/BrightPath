/**
 * Slice C4: durable issuance budgets.
 *
 * ESE "Abuse, storage and operations": budgets are durable, atomic and keyed —
 * "use keyed identifiers for budgets, not clear mailbox/IP logs". This module
 * derives the keyed identifier and the fixed window bucket, and names the one
 * closed denial reason a charge refusal carries. It performs no I/O: the store
 * runs the single atomic charge statement inside the reservation transaction.
 */
import { createHmac } from 'node:crypto';
import { normalizeBudgetIdentifier } from '../../../common/session-custody/budget-identifier.helper';

const KEYED = /^[0-9a-f]{64}$/;

/**
 * HMAC-SHA256 of the normalized recipient under the configured fingerprint key.
 *
 * The mailbox is normalized (trimmed, lower-cased) so one identity has one
 * budget, and only the digest is durable: without the key a stored row cannot
 * be reversed into an address, and the same address under two deployments
 * yields two unrelated keys.
 */
export function systemEmailRecipientKey(
  key: Buffer,
  recipient: string,
): string {
  if (!Buffer.isBuffer(key) || key.length < 32) {
    throw new Error('SYSTEM_EMAIL_INVALID_FINGERPRINT_KEY');
  }
  const normalized = normalizeBudgetIdentifier(recipient);
  if (!normalized || normalized.length > 320 || /\s/.test(normalized)) {
    throw new Error('SYSTEM_EMAIL_INVALID_RECIPIENT');
  }
  return createHmac('sha256', key).update(normalized, 'utf8').digest('hex');
}

/**
 * The window bucket for `now`: fixed `windowSeconds` buckets aligned to the
 * epoch. A charge and its ceiling test share this bucket, so the same second
 * always resolves to the same row and a bucket boundary starts a fresh count.
 */
export function systemEmailWindowStart(now: Date, windowSeconds: number): Date {
  if (!Number.isSafeInteger(windowSeconds) || windowSeconds < 1) {
    throw new Error('SYSTEM_EMAIL_INVALID_BUDGET_WINDOW');
  }
  const size = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / size) * size);
}

/** A refused charge: over the ceiling within the window. Nothing was initiated. */
export class SystemEmailBudgetExceededError extends Error {
  readonly reason = 'BUDGET_EXCEEDED' as const;

  constructor() {
    super('SYSTEM_EMAIL_BUDGET_EXCEEDED');
    this.name = 'SystemEmailBudgetExceededError';
  }
}

export function isKeyedIdentifier(value: unknown): value is string {
  return typeof value === 'string' && KEYED.test(value);
}
