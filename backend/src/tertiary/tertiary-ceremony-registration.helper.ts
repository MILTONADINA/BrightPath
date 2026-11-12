import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { stateConflict } from './tertiary-db.helper';

/** The refusal each non-ok registration verdict raises. */
export const REGISTRATION_REFUSALS = {
  superseded: () =>
    stateConflict(
      'This ceremony version was replaced; register for the current version',
    ),
  closed: () => stateConflict('Registration for this ceremony has closed'),
  audience: () =>
    new DomainException(
      ErrorCode.TERTIARY_AUDIENCE_MISMATCH,
      'This ceremony is not open to your audience',
    ),
  full: () =>
    new DomainException(
      ErrorCode.TERTIARY_CAPACITY_FULL,
      'This ceremony is full',
    ),
} as const;
