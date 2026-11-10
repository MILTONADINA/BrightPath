import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALUMNI_DM_OPERATION_KEY,
  AlumniDmOperationId,
  InjectAlumniDmEnabledOperations,
} from './alumni-dm-operations';

/**
 * Fails closed before any domain read: a feature-45 operation the release
 * profile does not admit answers 404 RELEASE.OPERATION.DISABLED (O-53-4). A
 * handler without @AlumniDmOperation(...) is refused too (no implicit admit).
 */
@Injectable()
export class AlumniDmOperationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectAlumniDmEnabledOperations()
    private readonly enabled: ReadonlySet<AlumniDmOperationId>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<
      AlumniDmOperationId | undefined
    >(ALUMNI_DM_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    if (operation !== undefined && this.enabled.has(operation)) return true;
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled for this release.',
    );
  }
}
