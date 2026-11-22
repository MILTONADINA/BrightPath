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

/** The duty a declared capability is checked under (LB-06-F04). */
export interface FinanceCollectionCapabilityNeed {
  capability: FinanceCollectionCapabilityId;
  duty: 'RECORD' | 'APPROVE';
}

/** Declares the one capability a finance-collection handler needs. */
export const RequiresFinanceCollectionCapability = (
  id: FinanceCollectionCapabilityId,
) => SetMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, id);

/**
 * Declares that a handler needs the APPROVE duty of a capability whose closed
 * id also admits the request (a reversal decision): recording authority alone
 * is refused, so the approver is not the preparer (LB-06-F04).
 */
export const RequiresFinanceCollectionApproval = (
  id: FinanceCollectionCapabilityId,
) =>
  SetMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, {
    capability: id,
    duty: 'APPROVE',
  } satisfies FinanceCollectionCapabilityNeed);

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
    const declared = this.reflector.getAllAndOverride<
      | FinanceCollectionCapabilityId
      | FinanceCollectionCapabilityNeed
      | undefined
    >(FINANCE_COLLECTION_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const needed =
      typeof declared === 'string' ? declared : declared?.capability;
    const approval =
      typeof declared === 'object' && declared.duty === 'APPROVE';
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Grants are never read for an impersonated subject (FR-016): 403.
    const actorId = requestGrantPrincipalId(req);
    const schools = needed
      ? await (approval
          ? this.capability.organizationsWithApproval(tenantId, actorId, needed)
          : this.capability.organizationsWith(tenantId, actorId, needed))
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
