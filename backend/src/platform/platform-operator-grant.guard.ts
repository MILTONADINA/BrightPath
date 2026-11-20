import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { livePlatformRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-AUTHZ-044: a platform control-plane route (tenant lifecycle) is
 * authorized by a LIVE platform-operator grant in the grant store, read on
 * every request. A role label (`platform_admin`) alone never admits it.
 */
@Injectable()
export class PlatformOperatorGrantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principalId = req.user?.sub;
    const rows = principalId
      ? await livePlatformRoleGrants(this.prisma, {
          principalId,
          now: new Date(),
        })
      : [];
    if (rows.length === 0)
      throw new ForbiddenException('Platform operator authority required');
    return true;
  }
}
