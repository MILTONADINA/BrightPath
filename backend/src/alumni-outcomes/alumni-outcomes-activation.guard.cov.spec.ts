import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniOutcomesActivationGuard } from './alumni-outcomes-activation.guard';

jest.mock('./alumni-outcomes-register', () => ({
  rowActivationBlockers: jest.fn(() => []),
}));
jest.mock('./alumni-outcomes-scope.helper', () => ({
  recordAlumniOutcomesSignal: jest.fn(),
}));

import { rowActivationBlockers } from './alumni-outcomes-register';

describe('AlumniOutcomesActivationGuard', () => {
  function context(operation: unknown, roles: string[]) {
    return {
      getHandler: () => 'handler',
      getClass: () => 'class',
      switchToHttp: () => ({
        getRequest: () => ({ authorizedRoles: roles }),
      }),
    };
  }

  it('refuses an unbound operation everywhere and a blocked row only where restricted', () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => undefined),
    } as unknown as Reflector;
    const guard = new AlumniOutcomesActivationGuard(reflector);
    const unbound = (() => {
      try {
        guard.canActivate(context(undefined, []) as never);
      } catch (e) {
        return e;
      }
      return undefined;
    })();
    expect((unbound as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );

    (reflector.getAllAndOverride as jest.Mock).mockReturnValue({
      row: 'CHAPTERS',
      capability: 'alumni.chapters.read',
    });
    process.env.VERCEL_ENV = 'production';
    (rowActivationBlockers as jest.Mock).mockReturnValueOnce(['off']);
    const disabled = (() => {
      try {
        guard.canActivate(context({}, ['teacher']) as never);
      } catch (e) {
        return e;
      }
      return undefined;
    })();
    expect((disabled as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );

    delete process.env.VERCEL_ENV;

    // Not restricted: the stored capability guard decides next.
    (rowActivationBlockers as jest.Mock).mockReturnValueOnce(['off']);
    expect(guard.canActivate(context({}, []) as never)).toBe(true);
  });
});
