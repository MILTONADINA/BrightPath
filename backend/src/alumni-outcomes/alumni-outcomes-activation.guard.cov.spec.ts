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
jest.mock('../common/capabilities/alumni-outcomes.capabilities', () => ({
  rolesHoldAlumniOutcomesCapability: jest.fn(() => false),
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

  it('refuses an unbound operation and a caller without the capability', () => {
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

    (rowActivationBlockers as jest.Mock).mockReturnValueOnce([]);
    const denied = (() => {
      try {
        guard.canActivate(context({}, ['teacher']) as never);
      } catch (e) {
        return e;
      }
      return undefined;
    })();
    expect((denied as DomainException).code).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
  });
});
