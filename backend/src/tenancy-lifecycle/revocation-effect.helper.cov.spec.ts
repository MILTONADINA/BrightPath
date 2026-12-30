import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertEffectTransition,
  effectStateOnRevocation,
  effectStatusLabel,
} from './revocation-effect.helper';

describe('revocation effect state', () => {
  it('marks only an initiated effect indeterminate and labels every state', () => {
    expect(effectStateOnRevocation('initiated')).toBe('indeterminate');
    expect(effectStateOnRevocation('succeeded')).toBe('succeeded');
    expect(effectStatusLabel('initiated')).toBe('Outcome unknown, reconciling');
    expect(effectStatusLabel('indeterminate')).toBe(
      'Outcome unknown, reconciling',
    );
    expect(effectStatusLabel('succeeded')).toBe('Completed');
    expect(effectStatusLabel('failed')).toBe('Did not complete');
  });

  it('allows a proof settlement and refuses a transition without proof', () => {
    expect(() =>
      assertEffectTransition('indeterminate', 'failed', 'proof-1'),
    ).not.toThrow();
    const error = (() => {
      try {
        assertEffectTransition('succeeded', 'failed', '  ');
      } catch (e) {
        return e;
      }
      return undefined;
    })();
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.REVOCATION_EFFECT_IMMUTABLE,
    );
  });
});
