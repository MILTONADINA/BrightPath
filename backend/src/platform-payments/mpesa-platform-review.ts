import type {
  PlatformPaymentExpected,
  PlatformPaymentObservation,
} from './platform-payment-contract';
import { object, parseCallback } from './platform-payment-helper';

type MpesaReviewFact = NonNullable<PlatformPaymentObservation['mpesa']>;

function stkCallback(raw: Buffer) {
  const callback = object(object(parseCallback(raw).Body).stkCallback);
  const code =
    typeof callback.ResultCode === 'number' ||
    typeof callback.ResultCode === 'string'
      ? String(callback.ResultCode)
      : '';
  return { code, metadata: callback.CallbackMetadata };
}

function metadataItems(metadata: unknown): unknown[] | null {
  if (metadata === undefined) return [];
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata))
    return null;
  const items = object(metadata).Item;
  return Array.isArray(items) ? (items as unknown[]) : null;
}

/**
 * Checks that need no provider answer, so a failed query cannot lose them.
 * Unsigned callback bytes can hold an attempt, never establish settlement.
 */
export function mpesaCallbackReview(
  raw: Buffer,
  expected: PlatformPaymentExpected,
): MpesaReviewFact {
  const { code, metadata } = stkCallback(raw);
  const items = metadataItems(metadata);
  if (!items) return { reason: 'malformed_metadata' };
  const names = new Set<string>();
  let amount: unknown, receipt: string | undefined;
  for (const entry of items) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry))
      return { reason: 'malformed_metadata' };
    const item = object(entry);
    if (typeof item.Name !== 'string' || !item.Name)
      return { reason: 'malformed_metadata' };
    if (names.has(item.Name)) return { reason: 'duplicate_metadata' };
    names.add(item.Name);
    if (item.Name === 'Amount') amount = item.Value;
    if (
      item.Name === 'MpesaReceiptNumber' &&
      typeof item.Value === 'string' &&
      /^[A-Za-z0-9_-]{1,64}$/.test(item.Value)
    )
      receipt = item.Value;
  }
  const report: MpesaReviewFact = receipt
    ? { receipt, provenance: 'provider_reported_unverified' }
    : {};
  if (!['0', '1032'].includes(code))
    return { ...report, reason: 'unknown_callback_code' };
  if (code === '0') {
    if (amount === undefined)
      return { ...report, reason: 'missing_callback_amount' };
    const spelling =
      typeof amount === 'number' || typeof amount === 'string'
        ? String(amount)
        : '';
    if (
      !/^[0-9]+(?:\.0{1,2})?$/.test(spelling) ||
      BigInt(spelling.split('.')[0]) * 100n !== BigInt(expected.amountMinor)
    )
      return { ...report, reason: 'callback_amount_mismatch' };
  }
  return report;
}

/** Only two definite answers can contradict; an unclear query stays retryable. */
export function mpesaCallbackContradicts(
  raw: Buffer,
  observation: PlatformPaymentObservation,
): boolean {
  const { code } = stkCallback(raw);
  return (
    (code === '0' && observation.status === 'failed') ||
    (code === '1032' && observation.status === 'paid')
  );
}
