import type { ValidationError } from 'class-validator';
import { ErrorCode } from '../errors/error-codes';
import {
  classifyConstraint,
  flattenValidationErrors,
  primaryValidationCode,
} from './validation-failure';

const err = (over: Partial<ValidationError>): ValidationError =>
  ({ property: 'f', ...over }) as ValidationError;

describe('validation-failure coverage gaps', () => {
  it('classifies isDefined as a required field', () => {
    expect(classifyConstraint('isDefined', 'f')).toBe(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
    );
  });

  it('keeps a generic message for empty-string, symbol and absent values', () => {
    const issues = flattenValidationErrors([
      err({ value: '', constraints: { isNotEmpty: 'must not be empty' } }),
      err({
        property: 'g',
        value: Symbol('s'),
        constraints: { isString: 'g must be text' },
      }),
    ]);
    expect(issues.map((i) => i.message)).toEqual([
      'must not be empty',
      'g must be text',
    ]);
  });

  it('stops walking at the issue cap across errors and within one error', () => {
    const many = Array.from({ length: 1100 }, (_, i) =>
      err({ property: `p${i}`, constraints: { a: 'm1', b: 'm2' } }),
    );
    expect(flattenValidationErrors(many)).toHaveLength(2000);
    const constraints = Object.fromEntries(
      Array.from({ length: 2500 }, (_, i) => [`c${i}`, 'm']),
    );
    expect(flattenValidationErrors([err({ constraints })])).toHaveLength(2000);
    const nested = flattenValidationErrors([
      err({ children: [err({ property: 'c', constraints: { a: 'x' } })] }),
    ]);
    expect(nested[0].path).toBe('f.c');
  });

  it('falls back to the generic code when there are no issues', () => {
    expect(primaryValidationCode([])).toBe(ErrorCode.VALIDATION_FAILED);
  });
});
