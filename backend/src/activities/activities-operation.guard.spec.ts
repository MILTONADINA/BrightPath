import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ActivityOperationGuard } from './activities-operation.guard';
import {
  ActivityOperation,
  ActivityOperationId,
  ENABLED_ACTIVITY_OPERATIONS,
} from './activities-operations';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

class FixtureController {
  @ActivityOperation('ACTIVITY_PARTICIPATION_RECORD')
  record() {
    return 'ok';
  }

  undeclared() {
    return 'ok';
  }
}

function contextFor(method: keyof FixtureController): ExecutionContext {
  const handler = FixtureController.prototype[method];
  return {
    getHandler: () => handler,
    getClass: () => FixtureController,
  } as unknown as ExecutionContext;
}

function guardWith(enabled: ReadonlySet<ActivityOperationId>) {
  return new ActivityOperationGuard(new Reflector(), enabled);
}

describe('FR-007 activity operation admission', () => {
  it('FR-007: the first-school release profile admits no activity operation', () => {
    expect(ENABLED_ACTIVITY_OPERATIONS.size).toBe(0);
  });

  it('FR-007: a declared but unadmitted operation answers RELEASE.OPERATION.DISABLED before any domain read', () => {
    const guard = guardWith(ENABLED_ACTIVITY_OPERATIONS);
    let thrown: unknown;
    try {
      guard.canActivate(contextFor('record'));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });

  it('FR-007: an operation admitted by the profile passes the guard', () => {
    const guard = guardWith(
      new Set<ActivityOperationId>(['ACTIVITY_PARTICIPATION_RECORD']),
    );
    expect(guard.canActivate(contextFor('record'))).toBe(true);
  });

  it('FR-007: a handler without an operation declaration is refused, never admitted by default', () => {
    const guard = guardWith(
      new Set<ActivityOperationId>(['ACTIVITY_PARTICIPATION_RECORD']),
    );
    expect(() => guard.canActivate(contextFor('undeclared'))).toThrow(
      DomainException,
    );
  });
});
