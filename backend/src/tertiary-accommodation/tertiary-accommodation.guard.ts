import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { TertiaryAccommodationCapability } from '../common/capabilities/tertiary-accommodation.capabilities';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { TertiaryAccommodationGrants } from './tertiary-accommodation.grants';

const CAPABILITY_KEY = 'tertiaryAccommodationCapability';

/** Declares the one capability an accommodation handler needs. */
export const RequiresAccommodationCapability = (
  capability: TertiaryAccommodationCapability,
) => SetMetadata(CAPABILITY_KEY, capability);

/**
 * Feature 06 FR-017: the request scope becomes exactly the schools where the
 * declared capability is held. No role label is read; a handler that declares
 * no capability, and an impersonated request, are refused.
 */
@Injectable()
export class TertiaryAccommodationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly grants: TertiaryAccommodationGrants,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<
      TertiaryAccommodationCapability | undefined
    >(CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const principalId = requestGrantPrincipalId(req);
    const schools = capability
      ? await this.grants.schoolsWith(tenantId, principalId, capability)
      : [];
    if (schools.length === 0) {
      throw new ForbiddenException(
        'The accommodation capability for this operation is required.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
