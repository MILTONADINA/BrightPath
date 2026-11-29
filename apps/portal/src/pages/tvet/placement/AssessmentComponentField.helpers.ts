import type { AssessmentRequirementComponent } from '@/lib/api/tvet/placement-detail';

const DECIMAL = /^\d{1,8}(\.\d{1,2})?$/;

/** Exact 2dp decimal-string comparison (no floating point). */
export function compareDecimal(a: string, b: string): number {
  const scaled = (v: string) => {
    const [whole, frac = ''] = v.split('.');
    return BigInt(whole) * BigInt(100) + BigInt((frac + '00').slice(0, 2));
  };
  const x = scaled(a);
  const y = scaled(b);
  return x === y ? 0 : x < y ? -1 : 1;
}

/** Client hint only: returns a problem message or null. The backend re-validates. */
export function componentValueProblem(c: AssessmentRequirementComponent, value: string): string | null {
  if (value === '') return 'Required';
  if (c.scale_kind === 'categorical') {
    return c.scale_values?.includes(value) ? null : 'Choose one of the listed values';
  }
  if (!DECIMAL.test(value)) return 'Enter a number with at most 2 decimal places';
  if (c.scale_min !== null && DECIMAL.test(c.scale_min) && compareDecimal(value, c.scale_min) < 0) {
    return `Must be at least ${c.scale_min}`;
  }
  if (c.scale_max !== null && DECIMAL.test(c.scale_max) && compareDecimal(value, c.scale_max) > 0) {
    return `Must be at most ${c.scale_max}`;
  }
  return null;
}
