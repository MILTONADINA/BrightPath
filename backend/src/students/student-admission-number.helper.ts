import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Admission numbers are required identifiers, not display-only text.
 *
 * Trim at every student write sink so `ADM-1` and ` ADM-1 ` cannot become two
 * tenant records, and reject whitespace-only values that would render as a
 * blank identity throughout rosters, invoices, and reports.
 */
export function normalizeAdmissionNumber(value?: string | null): string {
  const normalized = value?.trim();
  if (!normalized) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'admission_number is required',
    );
  }
  return normalized;
}
