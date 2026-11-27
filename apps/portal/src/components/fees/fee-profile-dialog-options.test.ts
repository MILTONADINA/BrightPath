import { describe, it, expect } from 'vitest';
import { FEE_PROFILE_CATEGORIES, FEE_PROFILE_FREQUENCIES, isFeeProfileCategory, isFeeProfileFrequency } from './fee-profile-dialog-options';

describe('fee profile dialog options', () => {
  it('accepts only the known fee categories', () => {
    expect(isFeeProfileCategory('boarding')).toBe(true);
    expect(FEE_PROFILE_CATEGORIES).toContain('uniform');
    expect(isFeeProfileCategory('tuition-fee')).toBe(false);
    expect(isFeeProfileCategory('')).toBe(false);
  });

  it('accepts only the known billing frequencies and labels each one for display', () => {
    expect(isFeeProfileFrequency('per_term')).toBe(true);
    expect(isFeeProfileFrequency('weekly')).toBe(false);
    expect(FEE_PROFILE_FREQUENCIES.find((f) => f.value === 'annual')?.label).toBe('Annual');
  });
});
