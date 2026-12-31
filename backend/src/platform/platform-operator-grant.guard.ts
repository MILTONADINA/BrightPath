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
      throw new ForbiddenException('Platform operator authority required');
    const principalId = req.user?.sub;
    if (!(await holdsLivePlatformOperator(this.prisma, principalId ?? '')))
      throw new ForbiddenException('Platform operator authority required');
    return true;
  }
}
