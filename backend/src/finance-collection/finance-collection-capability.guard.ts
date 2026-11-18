import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { FinanceCollectionCapabilityId } from '../common/capabilities/finance-collection.capabilities';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';

export const FINANCE_COLLECTION_CAPABILITY_KEY = 'financeCollectionCapability';

/** Declares the one capability a finance-collection handler needs. */
export const RequiresFinanceCollectionCapability = (
  id: FinanceCollectionCapabilityId,
) => SetMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, id);

/**
 * Authority is the declared capability held in a school of the caller's tenant;
 * no role label is read. The request scope becomes exactly the schools where
 * the capability is held, so a grant in one school never reaches a sibling.
 * A handler that declares no capability is refused. The refusal and its log
 * line carry no identifier (FR-001, `finance.access.denied`).
 */
@Injectable()
export class FinanceCollectionCapabilityGuard implements CanActivate {
  private readonly logger = new Logger('finance.access.denied');

  constructor(
    private readonly reflector: Reflector,
    private readonly capability: FinanceCollectionCapabilityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const needed = this.reflector.getAllAndOverride<
      FinanceCollectionCapabilityId | undefined
    >(FINANCE_COLLECTION_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Grants are never read for an impersonated subject (FR-016): 403.
    const actorId = requestGrantPrincipalId(req);
    const schools = needed
      ? await this.capability.organizationsWith(tenantId, actorId, needed)
      : [];
    if (schools.length === 0) {
      this.logger.warn(`denied capability=${needed ?? 'undeclared'}`);
      throw new ForbiddenException(
        'The finance capability for this operation is required.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
