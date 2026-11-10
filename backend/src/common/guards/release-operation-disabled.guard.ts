import { CanActivate, Injectable } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

/**
 * FIRST_SCHOOL_PORTAL_V1 disabled-route guard (FR-009 / FR-010, OWNER-EXPORT-001
 * Option A, O-53-4). An operation that the release profile does not admit is
 * refused with the registered RELEASE.OPERATION.DISABLED (404) before any
 * authentication, role check or domain read. It has no environment switch;
 * re-enabling an operation requires a profile change, not a flag.
 */
@Injectable()
export class ReleaseOperationDisabledGuard implements CanActivate {
  canActivate(): boolean {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available in this release.',
    );
  }
}
