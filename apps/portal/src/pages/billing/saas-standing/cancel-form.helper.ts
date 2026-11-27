/**
 * Feature 93 cancel form rules (UX only; the backend DTO and
 * validateCancellationEffectiveAt are authoritative).
 */
import { wallTimeToIsoWithOffset, type CancellationRequest } from '@/lib/api/saas-lifecycle';

export const REASON_MAX = 500;

export interface CancelFormValues {
  wallTime: string;
  reason: string;
}

export function validateCancelForm(
  values: CancelFormValues,
  timeZone: string,
  termEndsAt: string | null,
  now: Date = new Date(),
): { request?: Omit<CancellationRequest, 'base_version'>; errors: { wallTime?: string; reason?: string } } {
  const errors: { wallTime?: string; reason?: string } = {};
  const effectiveAt = values.wallTime ? wallTimeToIsoWithOffset(values.wallTime, timeZone) : null;
  if (!effectiveAt) errors.wallTime = 'Choose the date and time when service should stop.';
  else if (new Date(effectiveAt).getTime() <= now.getTime()) errors.wallTime = 'Choose a time in the future.';
  else if (termEndsAt && new Date(effectiveAt).getTime() > new Date(termEndsAt).getTime())
    errors.wallTime = 'Choose a time no later than the end of the current term.';
  if (!values.reason.trim()) errors.reason = 'Tell us why you are cancelling.';
  if (errors.wallTime || errors.reason || !effectiveAt) return { errors };
  return { request: { effective_at: effectiveAt, reason: values.reason.trim() }, errors };
}
