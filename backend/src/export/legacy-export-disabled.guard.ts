import { CanActivate, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * SC-007 / OWNER-EXPORT-001 Option A: the legacy synchronous export routes
 * (`GET /export/students/:format`, `GET /export/grades/:format`,
 * `GET /export/students/json`, `GET /export/staff/json`) stream a result built
 * inside the request with no frozen cohort, no retrieval re-authorization and no
 * disclosure receipt. They are unreachable in the V1 build: this guard runs first,
 * before authentication, role checks and any domain read, and refuses with the
 * registered `RELEASE.OPERATION.DISABLED` (404, O-53-4). It has no environment
 * switch, and no flag may re-enable a legacy route (FEATURE 52 rollout).
 */
@Injectable()
export class LegacyExportDisabledGuard implements CanActivate {
  canActivate(): boolean {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available in this release.',
    );
  }
}
