import type { ImportValidationIssue } from "../_shared/import-row-validation.ts";

export interface ValidationResultInput {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: ImportValidationIssue[];
  warnings: ImportValidationIssue[];
}

export function buildValidationResult(
  input: ValidationResultInput,
  errorLimit = 50,
  warningLimit = 20,
) {
  return {
    valid: input.errors.length === 0,
    totalRows: input.totalRows,
    validRows: input.validRows,
    invalidRows: input.invalidRows,
    errors: input.errors.slice(0, errorLimit),
    duplicates: [],
    warnings: input.warnings.slice(0, warningLimit),
    errorsTotal: input.errors.length,
    warningsTotal: input.warnings.length,
    errorsTruncated: input.errors.length > errorLimit,
    warningsTruncated: input.warnings.length > warningLimit,
  };
}
