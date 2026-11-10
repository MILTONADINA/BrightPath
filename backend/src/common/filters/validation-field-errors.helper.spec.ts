import { toFieldErrors } from './validation-field-errors.helper';
import { ErrorCode } from '../errors/error-codes';

describe('BPA-UX-ERROR-RECOVERY-AC-001 (FR-009): field_errors carries a typed code per field, never a value', () => {
  it('maps a missing required field to VALIDATION.FIELD_REQUIRED', () => {
    expect(
      toFieldErrors([
        { field: 'admission_number', constraints: { isNotEmpty: 'x' } },
      ]),
    ).toEqual([
      {
        path: 'admission_number',
        code: ErrorCode.VALIDATION_FIELD_REQUIRED,
      },
    ]);
  });

  it('maps any other failed rule to VALIDATION.FIELD_INVALID', () => {
    expect(
      toFieldErrors([{ field: 'email', constraints: { isEmail: 'x' } }]),
    ).toEqual([{ path: 'email', code: ErrorCode.VALIDATION_FIELD_INVALID }]);
  });

  it('keeps one entry per field and lets a required rule win over an invalid one', () => {
    const out = toFieldErrors([
      { field: 'phone', constraints: { matches: 'x' } },
      { field: 'phone', constraints: { isDefined: 'x', matches: 'y' } },
    ]);
    expect(out).toEqual([
      { path: 'phone', code: ErrorCode.VALIDATION_FIELD_REQUIRED },
    ]);
  });

  it('never echoes the submitted value or constraint text', () => {
    const out = toFieldErrors([
      {
        field: 'last_name',
        value: 'SECRET-VALUE',
        constraints: { maxLength: 'last_name must be shorter than 100' },
      },
    ]);
    expect(JSON.stringify(out)).not.toContain('SECRET-VALUE');
    expect(JSON.stringify(out)).not.toContain('shorter than');
    expect(Object.keys(out[0]).sort()).toEqual(['code', 'path']);
  });

  it('skips entries that are not validation objects instead of guessing', () => {
    expect(
      toFieldErrors(['plain string', null, { constraints: {} }, { field: '' }]),
    ).toEqual([]);
  });
});
