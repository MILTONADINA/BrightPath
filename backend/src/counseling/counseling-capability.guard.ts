import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { CounselingCapabilityId } from '../common/capabilities/counseling.capabilities';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { CounselingCapabilityService } from './counseling-capability.service';

export const COUNSELING_CAPABILITY_KEY = 'counselingCapability';

/** Declares the one capability a counseling handler needs (FR-007). */
export const RequiresCounselingCapability = (id: CounselingCapabilityId) =>
  SetMetadata(COUNSELING_CAPABILITY_KEY, id);

/**
 * Replaces the role-list gate on the legacy counseling routes (FR-007, C1).
 * Authority is the declared capability held in a school of the caller's tenant;
 * no role label is read. The school scope the handler then queries is exactly
 * the set of schools where the capability is held, so a grant in one school
 * never reaches another. An empty set refuses the route. A handler that declares no capability is
 * refused. The refusal text carries no identifier.
 */
@Injectable()
export class CounselingCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const needed = this.reflector.getAllAndOverride<
      CounselingCapabilityId | undefined
    >(COUNSELING_CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    // The real person: an impersonated request is refused before any read.
    const actorId = requestGrantPrincipalId(req);
    const schools = needed
      ? await this.capability.organizationsWith(tenantId, actorId, needed)
      : [];
    if (schools.length === 0) {
      throw new ForbiddenException(
        'The counseling capability for this operation is required.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
