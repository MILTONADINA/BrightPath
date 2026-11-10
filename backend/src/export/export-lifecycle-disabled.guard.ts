import { CanActivate, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-004 / OWNER-EXPORT-001 Option A: the export lifecycle routes are shipped
 * disabled. FIRST_SCHOOL_PORTAL_V1 has no exports, so this guard runs first and
 * refuses every lifecycle request with the registered RELEASE.OPERATION.DISABLED
 * (404, O-53-4) before authentication or any domain read. The service is
 * reachable only by a later profile that replaces this guard through release
 * admission; no flag here re-enables it.
 */
@Injectable()
export class ExportLifecycleDisabledGuard implements CanActivate {
  canActivate(): boolean {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available in this release.',
    );
  }
}
