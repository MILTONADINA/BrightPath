import type { MedicationSafetyCheck } from '@/lib/clinical/clinical-types';

/** Normalise the order's required check codes; null means "not available". */
export function requiredCheckCodes(codes: readonly string[] | null | undefined): string[] | null {
  if (!Array.isArray(codes)) return null;
  const clean = Array.from(
    new Set(codes.filter((c) => typeof c === 'string' && c.trim() !== '').map((c) => c.trim())),
  ).slice(0, 20);
  return clean.length === 0 ? null : clean;
}

/** True only when every required check has been confirmed by the nurse. */
export function allChecksConfirmed(
  required: readonly string[] | null,
  confirmed: Readonly<Record<string, boolean>>,
): boolean {
  return required !== null && required.every((code) => confirmed[code] === true);
}

/** The check results sent to the server: one entry per required code. */
export function toCheckResults(
  required: readonly string[],
  confirmed: Readonly<Record<string, boolean>>,
): MedicationSafetyCheck[] {
  return required.map((code) => ({ check_code: code, passed: confirmed[code] === true }));
}
