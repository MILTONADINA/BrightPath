import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_OPERATION_KEY,
  ActivityOperationId,
  InjectActivityEnabledOperations,
} from './activities-operations';

/**
 * Fails closed before any domain read: an activity operation that the release
 * profile does not admit answers the registered 404 RELEASE.OPERATION.DISABLED.
 * A handler without @ActivityOperation(...) is refused too (no implicit admit).
 */
@Injectable()
export class ActivityOperationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectActivityEnabledOperations()
    private readonly enabled: ReadonlySet<ActivityOperationId>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<
      ActivityOperationId | undefined
    >(ACTIVITY_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    if (operation !== undefined && this.enabled.has(operation)) return true;
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled for this release.',
    );
  }
}
