import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { assertProvisioningOperator } from './tenant-provisioning-operator.helper';

type OperatorRequest = {
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
};

const logger = new Logger('TenantProvisioningAuthority');

/**
 * INV-AUTHZ-173: the provisioning routes are authorized before the handler
 * from the authority the product itself issues, the live role-grant store
 * (BP-TENANT-PROVISION-001 held by a live PLATFORM platform_operator grant),
 * never from a user_roles label. No product path writes a platform_admin
 * user_roles row; the bootstrap operator holds only the PLATFORM grant.
 *
 * A tenant-bound principal is never the platform operator, and an
 * impersonated request is refused by requestGrantPrincipalId. The provisioning
 * write gets the same check inside TenantProvisioningStepUpGuard; this guard
 * gives it to the status read. Denials log a code only (INV-SEC-005).
 */
@Injectable()
export class TenantProvisioningOperatorGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<OperatorRequest>();
    if (req.user?.tenant_id) {
      logger.warn(
        `tenant.provision denied: ${ErrorCode.ACCESS_AUTHORITY_DENIED}`,
      );
      throw new DomainException(
        ErrorCode.ACCESS_AUTHORITY_DENIED,
        'Not permitted',
      );
    }
    await assertProvisioningOperator(
      this.prisma,
      requestGrantPrincipalId(req),
      new Date(),
    );
    return true;
  }
}
