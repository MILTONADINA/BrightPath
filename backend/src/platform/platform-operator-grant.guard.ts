import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isImpersonatedRequest } from '../common/request-identity';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';

/** INV-AUTHZ-048's registered capability refusal, as RolesGuard answers it. */
const refusal = () =>
  new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message: 'Platform operator authority required',
  });

/**
 * INV-AUTHZ-044: a platform control-plane route (tenant lifecycle) is
 * authorized by a LIVE platform-operator grant in the grant store, read on
 * every request, for a principal with no tenant. A role label
 * (`platform_admin`) alone never admits it.
 */
@Injectable()
export class PlatformOperatorGrantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (isImpersonatedRequest(req) || req.user?.tenant_id)
      throw refusal();
    const principalId = req.user?.sub;
    if (!(await holdsLivePlatformOperator(this.prisma, principalId ?? '')))
      throw refusal();
    return true;
  }
}
