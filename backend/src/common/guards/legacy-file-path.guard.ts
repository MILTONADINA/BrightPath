import { CanActivate, Injectable } from '@nestjs/common';
import { DomainException, ErrorCode } from '../errors';

/**
 * Closes a legacy multipart / public-URL publication path (FR-001, FR-002).
 *
 * The guard has no environment or feature-flag input by design: a legacy path
 * stays closed in every runtime until its owning module migrates to the
 * reserve -> confirm -> quarantine -> scan -> attach lifecycle. It runs after
 * the controller's authentication guards and before any multipart interceptor,
 * so no byte is parsed, stored, signed or attached.
 */
@Injectable()
export class LegacyFilePathGuard implements CanActivate {
  canActivate(): boolean {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is disabled until it uses the private file lifecycle.',
      { lifecycle: ErrorCode.FILE_LIFECYCLE_REQUIRED },
    );
  }
}
