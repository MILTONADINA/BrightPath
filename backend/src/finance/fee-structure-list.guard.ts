import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  type ExecutionContext,
} from '@nestjs/common';
import { assertNoSuppliedTenantMismatch } from '../auth/role-grants/school-capability-scope.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';

/**
 * Feature 19 FR-019 (PROVISIONAL): the fee structures screen keeps the labels
 * that read it today. Whom they refuse is admitted by the stored grant the bulk
 * invoice writer asks for, at exactly the granted schools. A read: no new
 * second-factor proof is asked.
 */
@Injectable()
export class FeeStructureListGuard extends RolesGuard {
  private readonly listLogger = new Logger(FeeStructureListGuard.name);

  @Inject(FinanceCollectionCapabilityService)
  private readonly grants!: FinanceCollectionCapabilityService;

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      return await super.canActivate(context);
    } catch (refusal) {
      if (!(refusal instanceof ForbiddenException)) throw refusal;
      const req = context.switchToHttp().getRequest<RoleScopedRequest>();
      const tenantId = requireTenantId(req.user?.tenant_id);
      const actorId = requestGrantPrincipalId(req);
      const schools = await this.grants.organizationsWith(
        tenantId,
        actorId,
        'finance.invoice.issue',
      );
      if (schools.length === 0) throw refusal;
      assertNoSuppliedTenantMismatch(req, tenantId, actorId, this.listLogger);
      req.organizationScope = { tenantWide: false, organizationIds: schools };
      return true;
    }
  }
}
