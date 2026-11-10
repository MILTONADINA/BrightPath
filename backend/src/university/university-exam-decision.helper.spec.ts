import { ConflictException } from '@nestjs/common';
import { assertRegistrationTransition } from './university-exam-decision.helper';

describe('FR-004 registration decision policy', () => {
  it('starts from a non-approved state and allows only policy transitions', () => {
    expect(assertRegistrationTransition('pending', 'approved')).toBe('pending');
    expect(assertRegistrationTransition('pending', 'denied')).toBe('pending');
    expect(assertRegistrationTransition('approved', 'corrected')).toBe(
      'approved',
    );
  });

  it('treats the legacy registered value as pending', () => {
    expect(assertRegistrationTransition('registered', 'approved')).toBe(
      'pending',
    );
  });

  it('refuses approving a registration that is not pending and leaving corrected', () => {
    expect(() => assertRegistrationTransition('denied', 'approved')).toThrow(
      ConflictException,
    );
    expect(() => assertRegistrationTransition('corrected', 'approved')).toThrow(
      ConflictException,
    );
    expect(() =>
      assertRegistrationTransition('corrected', 'cancelled'),
    ).toThrow(ConflictException);
  });
});
