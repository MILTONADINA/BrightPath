import { describe, expect, it } from 'vitest';
import { isSalaryInputValid, salaryForEdit, salaryForPatch } from '@/components/staff/staffSalary';

describe('staff salary fixed-point boundary', () => {
  it('hydrates Decimal wire values without binary-float conversion', () => {
    expect(salaryForEdit('1234.5')).toBe('1234.50');
    expect(salaryForEdit('1234.50')).toBe('1234.50');
  });

  it('emits only exact non-negative Decimal(15,2) strings', () => {
    expect(salaryForPatch('85000.25')).toBe('85000.25');
    expect(salaryForPatch('')).toBeUndefined();
    expect(isSalaryInputValid('85000.25')).toBe(true);
    expect(() => salaryForPatch('85000.2')).toThrow(/exactly two decimal/i);
    expect(() => salaryForPatch('-1.00')).toThrow(/exactly two decimal/i);
  });
});
