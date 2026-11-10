import { ErrorCode } from '../errors/error-codes';

/** One field-level validation failure. Carries no submitted value (FR-009). */
export interface FieldError {
  path: string;
  code:
    ErrorCode.VALIDATION_FIELD_REQUIRED | ErrorCode.VALIDATION_FIELD_INVALID;
}

/** class-validator constraint names that mean "the field must be supplied". */
const REQUIRED_CONSTRAINTS = new Set([
  'isDefined',
  'isNotEmpty',
  'arrayNotEmpty',
  'isNotEmptyObject',
]);

/**
 * Converts the ValidationPipe exceptionFactory errors (`{ field, constraints }`)
 * into additive `{ path, code }` entries. One entry per field: a required
 * constraint wins over any other failure on the same field. Entries that are not
 * shaped like a validation error are skipped, never guessed at.
 */
export function toFieldErrors(errors: readonly unknown[]): FieldError[] {
  const byPath = new Map<string, FieldError>();
  for (const entry of errors) {
    if (!entry || typeof entry !== 'object') continue;
    const { field, constraints } = entry as {
      field?: unknown;
      constraints?: unknown;
    };
    if (typeof field !== 'string' || field.trim() === '') continue;
    const names =
      constraints && typeof constraints === 'object'
        ? Object.keys(constraints as Record<string, unknown>)
        : [];
    const required = names.some((name) => REQUIRED_CONSTRAINTS.has(name));
    const code = required
      ? ErrorCode.VALIDATION_FIELD_REQUIRED
      : ErrorCode.VALIDATION_FIELD_INVALID;
    const existing = byPath.get(field);
    if (!existing || (required && existing.code !== code)) {
      byPath.set(field, { path: field, code });
    }
  }
  return [...byPath.values()];
}
