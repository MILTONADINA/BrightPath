import { CanActivate, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * O-32-1 and OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS (features/
 * feature-32-recruitment.md, "Decisions applied 2026-10-09"): release 1 has no
 * applicant surface and issues no applicant capability token. Every public
 * recruitment route is compiled but unadmitted, so this guard runs first on it
 * and answers the single registered disabled-operation response
 * `RELEASE.OPERATION.DISABLED` (404, O-53-4) before any domain read. It has no
 * environment switch; a later recruitment profile replaces it with release
 * admission, never with a flag.
 */
@Injectable()
export class RecruitmentPublicIntakeDisabledGuard implements CanActivate {
  canActivate(): boolean {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available in this release.',
    );
  }
}
