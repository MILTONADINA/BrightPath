import {
  mapTransitionWriteError,
  noActiveMembership,
  periodUnavailable,
} from './learner-membership-errors.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('learner-membership error helpers', () => {
  it('builds the coded refusals', () => {
    expect(noActiveMembership()).toBeInstanceOf(DomainException);
    expect(noActiveMembership()).toMatchObject({
      code: ErrorCode.PROGRESSION_MEMBERSHIP_NOT_ACTIVE,
    });
    expect(periodUnavailable()).toMatchObject({
      code: ErrorCode.PROGRESSION_COHORT_UNAVAILABLE,
    });
  });
  it('maps a unique violation to a transition conflict, others untouched', () => {
    expect(mapTransitionWriteError({ code: 'P2002' })).toBeInstanceOf(
      DomainException,
    );
    const e = { code: 'P2003' };
    expect(mapTransitionWriteError(e)).toBe(e);
    expect(mapTransitionWriteError(null)).toBeNull();
    expect(mapTransitionWriteError('s')).toBe('s');
  });
});
