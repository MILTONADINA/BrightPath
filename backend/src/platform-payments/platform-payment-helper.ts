import { createHash, timingSafeEqual } from 'node:crypto';
import type { PlatformPaymentExpected } from './platform-payment-contract';

export class PlatformPaymentError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export function refuse(code: string): never {
  throw new PlatformPaymentError(code);
}

export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return refuse('PLATFORM_PAYMENT_UNVERIFIED');
  return value as Record<string, unknown>;
}

export function text(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 256)
    return refuse('PLATFORM_PAYMENT_UNVERIFIED');
  return value;
}

export function parseCallback(raw: Buffer): Record<string, unknown> {
  if (raw.length > 65536) return refuse('PLATFORM_PAYMENT_UNVERIFIED');
  try {
    return object(JSON.parse(raw.toString('utf8')));
  } catch {
    return refuse('PLATFORM_PAYMENT_UNVERIFIED');
  }
}

export function fingerprint(value: Buffer | string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function equal(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A provider number matches stored minor units only as an exact safe integer. */
export function isExactUnits(value: unknown, units: string): boolean {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    BigInt(value) === BigInt(units)
  );
}

/** Card callback age, either direction, in whole milliseconds. */
export function withinFiveMinutes(now: Date, seconds: string): boolean {
  const age = BigInt(now.getTime()) - BigInt(seconds) * 1000n;
  return age >= -300000n && age <= 300000n;
}

/** Every field of the journalled terms must match; key order is irrelevant. */
export function sameExpected(
  journalled: PlatformPaymentExpected,
  stored: PlatformPaymentExpected,
): boolean {
  return Object.keys(journalled).every(
    (field) =>
      stored[field as keyof PlatformPaymentExpected] ===
      journalled[field as keyof PlatformPaymentExpected],
  );
}

export function validateExpected(e: PlatformPaymentExpected): void {
  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (
    ![e.paymentId, e.tenantId, e.schoolId, e.invoiceId].every((v) =>
      uuid.test(v),
    ) ||
    !e.quoteId ||
    e.quoteId.length > 128 ||
    !/^[A-Z]{2}$/.test(e.country) ||
    !['USD', 'KES'].includes(e.currency) ||
    !/^[1-9][0-9]{0,63}$/.test(e.amountMinor)
  )
    refuse('PLATFORM_PAYMENT_INVALID_QUOTE');
}
