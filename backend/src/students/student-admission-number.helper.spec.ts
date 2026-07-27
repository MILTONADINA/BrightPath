import { normalizeAdmissionNumber } from './student-admission-number.helper';
import { ErrorCode } from '../common/errors/error-codes';

describe('normalizeAdmissionNumber', () => {
  it('trims surrounding whitespace so equivalent identifiers cannot diverge', () => {
    expect(normalizeAdmissionNumber('  ADM-001  ')).toBe('ADM-001');
  });

  it('rejects a whitespace-only identifier', () => {
    expect(() => normalizeAdmissionNumber('   ')).toThrow(
      expect.objectContaining({
        code: ErrorCode.VALIDATION_FIELD_REQUIRED,
      }),
    );
  });
});
