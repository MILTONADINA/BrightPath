import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** INV-SEC-253: authorize before pipes and before any audit disclosure. */
@Injectable()
export class SecurityLockoutsGuard implements CanActivate {
  private readonly logger = new Logger(SecurityLockoutsGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    // A role implication or school-local assignment cannot borrow another
    // role's tenant-wide scope. Only an explicit live security row admits.
    if (
      !req.user?.tenant_id ||
      req.user.impersonationSessionId ||
      !req.organizationScope?.tenantWide ||
      !req.authorizedRoleRows?.some(
        (row) => row.role === UserRole.SECURITY && row.organization_id === null,
      )
    ) {
      this.logger.warn(
        'lockout read denied: tenant-wide security authority required',
      );
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'Operation not permitted',
      );
    }
    return true;
  }
}
