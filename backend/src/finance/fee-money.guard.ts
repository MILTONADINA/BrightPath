import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { financeForbidden } from './finance-refusal';
import { requireFeeFactor } from '../finance-collection/finance-collection-capability.guard';

/** The legacy writer takes an explicit school set, never role-derived scope. */
@Injectable()
export class BulkInvoiceGrantGuard implements CanActivate {
  constructor(private readonly grants: FinanceCollectionCapabilityService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const actor = requestGrantPrincipalId(req);
    const schools = await this.grants.organizationsWith(
      requireTenantId(req.user?.tenant_id),
      actor,
      'finance.invoice.issue',
    );
    if (!schools.length)
      throw financeForbidden('Missing invoice issuing grant');
    requireFeeFactor(req);
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
