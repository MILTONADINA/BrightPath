import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

export const PLATFORM_OPERATOR_DOOR_KEY = 'platformOperatorDoor';

/**
 * PS-AC1: a RolesGuard route of the platform operator. A caller the role labels
 * refuse is admitted by the live grant read below: no product path writes a
 * platform label. `also` keeps a route's other label admissions.
 */
export const RolesOrPlatformOperator = (...also: Parameters<typeof Roles>) =>
  applyDecorators(
    Roles(UserRole.PLATFORM_ADMIN, ...also),
    SetMetadata(PLATFORM_OPERATOR_DOOR_KEY, true),
  );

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
    const principalId = req.user?.sub;
    // PS-AC4: a support session never borrows operator authority.
    if (
      isImpersonatedRequest(req) ||
      !(await holdsLivePlatformOperator(this.prisma, principalId ?? ''))
    )
      throw new ForbiddenException('Platform operator authority required');
    return true;
  }
}
