import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { admitBySchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';
import { sessionSecondFactorProven } from './university-authorization-context.helper';

/**
 * Feature 89 FR-021: admits only a stored named TERTIARY_OFFERING_CREATE grant
 * at the school. No role list and no role label; a support session is refused
 * (requestGrantPrincipalId throws), and a school outside the held ones answers
 * not found.
 */
@Injectable()
export class OfferingSectionMappingGuard implements CanActivate {
  private readonly logger = new Logger('authz.grant.denied');

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const principalId = requestGrantPrincipalId(request);
    const admitted = await admitBySchoolGrant(
      this.prisma,
      request,
      {
        tenantId: requireTenantId(request.user?.tenant_id),
        capability: 'TERTIARY_OFFERING_CREATE',
        secondFactorVerified: sessionSecondFactorProven(request, principalId),
        relationshipAuthorizedParams: [],
      },
      this.logger,
    );
    if (!admitted) {
      this.logger.warn('denied capability=TERTIARY_OFFERING_CREATE');
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    return true;
  }
}
