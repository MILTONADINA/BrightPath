const CANONICAL_SALARY = /^(?:0|[1-9]\d{0,12})\.\d{2}$/;

/** Render a Decimal(15,2) wire value without passing through binary floating point. */
export function salaryForEdit(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const text = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return '';
  const [whole, fraction = ''] = text.split('.');
  return `${whole}.${fraction.padEnd(2, '0')}`;
}

/** Salary PATCH values are canonical fixed-point strings, never JS numbers. */
export function salaryForPatch(value: string): string | undefined {
  const text = value.trim();
  if (!text) return undefined;
  if (!CANONICAL_SALARY.test(text)) {
    throw new Error('Salary must be a non-negative amount with exactly two decimal places');
  }
  return text;
}

export function isSalaryInputValid(value: string): boolean {
  return !value.trim() || CANONICAL_SALARY.test(value.trim());
}
