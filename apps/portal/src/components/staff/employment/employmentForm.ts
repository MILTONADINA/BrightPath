/**
 * feature-17 client-side form checks. UX only: the backend DTOs
 * (employment-relationships.dto.ts) are authoritative (CLAUDE.md rule 10).
 */
import type { EmploymentProofClass } from '@/lib/api/hr-employments';

export type FieldErrors = Partial<Record<string, string>>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PROOF_CLASS_LABELS: Record<EmploymentProofClass, string> = {
  paper_held_by_school: 'Paper contract held by the school',
};

export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function isUuid(value: string): boolean {
  return UUID.test(value.trim());
}

export function validatePeriod(from: string, to: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!isIsoDate(from)) errors.effective_from = 'Enter a start date.';
  if (to && !isIsoDate(to)) errors.effective_to = 'Enter a valid end date or leave it empty.';
  if (!errors.effective_from && to && !errors.effective_to && to <= from) {
    errors.effective_to = 'The end date must be after the start date.';
  }
  return errors;
}

export function validateProof(draft: { proof_issuer: string; proof_date: string }): FieldErrors {
  const errors: FieldErrors = {};
  const issuer = draft.proof_issuer.trim();
  if (issuer.length < 1 || issuer.length > 200) errors.proof_issuer = 'Say who issued the proof.';
  if (!isIsoDate(draft.proof_date)) errors.proof_date = 'Enter the proof date.';
  return errors;
}

export function validateReason(reason: string, key = 'reason'): FieldErrors {
  const trimmed = reason.trim();
  return trimmed.length < 1 || trimmed.length > 500 ? { [key]: 'Give a reason (up to 500 characters).' } : {};
}

/**
 * Convert a `datetime-local` value to an ISO 8601 instant carrying this
 * device's offset, so the instant sent is exactly the one shown. Returns
 * null for an empty or invalid value.
 */
export function localInputToOffsetInstant(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hh = pad(Math.floor(abs / 60));
  const mm = pad(abs % 60);
  const local = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:00`;
  return `${local}${sign}${hh}:${mm}`;
}
