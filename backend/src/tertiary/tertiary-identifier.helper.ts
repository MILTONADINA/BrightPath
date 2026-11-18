/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D2 - admission identifier format (FR-007,
 * US-84.6). Pure.
 *
 * The identifier is non-secret and stable: a non-secret namespace, an optional
 * non-sensitive year and an opaque sequence value, in a versioned format. By
 * construction it can encode nothing else - the formatter receives no learner
 * attribute at all (no nationality, faculty, department or disability), so a
 * later change to any attribute cannot change it. Possessing or guessing one
 * authenticates no principal and grants no record access: nothing in this
 * module reads a learner by identifier.
 */

export interface AdmissionNumberFormat {
  namespace: string;
  include_year: boolean;
  sequence_pad: number;
  separator: string;
}

export function formatAdmissionIdentifier(
  format: AdmissionNumberFormat,
  sequence: number,
  year: number,
): string {
  const padded = String(sequence).padStart(format.sequence_pad, '0');
  const parts = format.include_year
    ? [format.namespace, String(year), padded]
    : [format.namespace, padded];
  return parts.join(format.separator);
}

/** `admissionIdentifierAllowed(enrolment, format)`: only after the enrolment committed. */
export function admissionIdentifierAllowed(
  enrolment: { state: string } | null,
  format: Partial<AdmissionNumberFormat> | null,
): boolean {
  return (
    enrolment?.state === 'COMMITTED' &&
    typeof format?.namespace === 'string' &&
    typeof format.sequence_pad === 'number' &&
    typeof format.separator === 'string'
  );
}

/** School-local calendar year of an instant (INV-TIME-001). */
export function schoolLocalYear(instant: Date, timezone: string): number {
  return Number(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
    }).format(instant),
  );
}
