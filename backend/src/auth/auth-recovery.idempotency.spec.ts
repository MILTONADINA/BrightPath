import { Reflector } from '@nestjs/core';
import { SKIP_IDEMPOTENCY_KEY } from '../common/skip-idempotency.decorator';
import { AuthRecoveryController } from './auth-recovery.controller';

/**
 * SECURITY_SPEC 1.5 exempts exactly login, refresh and logout from the
 * idempotency cache ("No other route inherits this exemption"). The recovery
 * routes are not on that list, so neither may carry @SkipIdempotency, at class
 * or method level. The interceptor then covers both: a keyed retry of complete
 * after a lost response replays the outcome, and request dedupes.
 */
describe('AuthRecoveryController idempotency coverage (SECURITY_SPEC 1.5)', () => {
  const reflector = new Reflector();

  it('the controller class carries no idempotency skip', () => {
    expect(
      reflector.get(SKIP_IDEMPOTENCY_KEY, AuthRecoveryController),
    ).toBeUndefined();
  });

  it.each(['request', 'complete'] as const)(
    '%s is covered by the global IdempotencyInterceptor',
    (route) => {
      const handler = AuthRecoveryController.prototype[route];
      expect(
        reflector.getAllAndOverride(SKIP_IDEMPOTENCY_KEY, [
          handler,
          AuthRecoveryController,
        ]),
      ).toBeUndefined();
    },
  );
});
