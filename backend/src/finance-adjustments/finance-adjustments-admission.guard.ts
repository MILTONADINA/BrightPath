import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  financeAdjustmentsCapabilitiesForRole,
  type FinanceAdjustmentsCapability,
} from '../common/capabilities/finance-adjustments.capabilities';
import {
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
  type FinanceAdjustmentsOperationId,
} from './finance-adjustments.catalogue';
import { legacyFinanceWritersDisposed } from './finance-legacy-writers.inventory';

export const FINANCE_ADJUSTMENTS_OPERATION_KEY = 'financeAdjustmentsOperation';

/** Bind a handler to its catalogue operation (admission + capability). */
export const FinanceAdjustmentsOperation = (id: FinanceAdjustmentsOperationId) =>
  SetMetadata(FINANCE_ADJUSTMENTS_OPERATION_KEY, id);

/** Server-derived principal: never taken from the request body or query. */
export interface FinanceAdjustmentsPrincipal {
  tenantId: string;
  organizationId: string;
  actorId: string;
  operationId: string;
}

export type FinanceAdjustmentsRequest = {
  user?: { sub?: string; tenant_id?: string };
  financeAdjustmentsPrincipal?: FinanceAdjustmentsPrincipal;
};

/**
 * FR-005 / FR-001 boundary for every feature-18 route.
 *
 * 1. Admission: an operation not admitted by the catalogue answers the single
 *    registered `404 RELEASE.OPERATION.DISABLED` before any domain read.
 * 2. Principal: tenant and actor come from the verified JWT principal; the
 *    leaf school (ADR-006) comes from the one role row that grants any of the
 *    operation's capabilities. A tenant-wide (NULL school) row is not a leaf and grants
 *    nothing here; more than one school is ambiguous and denied.
 * 3. Denials are logged with the operation id and a reason code only: no
 *    tenant, school, actor, resource id or payload (FR-001, FR-004).
 */
@Injectable()
export class FinanceAdjustmentsAdmissionGuard implements CanActivate {
  private readonly logger = new Logger('FinanceAdjustmentsDenial');

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const id = this.reflector.get<string>(
      FINANCE_ADJUSTMENTS_OPERATION_KEY,
      context.getHandler(),
    );
    const operation = id ? findFinanceAdjustmentsOperation(id) : undefined;
    if (
      !operation ||
      !isFinanceAdjustmentsOperationAdmitted(
        operation,
        legacyFinanceWritersDisposed(),
      )
    ) {
      this.deny(id ?? 'unbound', 'not_admitted');
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not enabled',
      );
    }
    const req = context.switchToHttp().getRequest<FinanceAdjustmentsRequest>();
    const actorId = req.user?.sub;
    const tenantId = req.user?.tenant_id;
    if (!actorId || !tenantId) {
      this.deny(operation.id, 'no_principal');
      throw this.forbidden();
    }
    const organizationId = await this.resolveLeaf(
      tenantId,
      actorId,
      operation.capabilities,
    );
    if (!organizationId) {
      this.deny(operation.id, 'capability_missing');
      throw this.forbidden();
    }
    req.financeAdjustmentsPrincipal = {
      tenantId,
      organizationId,
      actorId,
      operationId: operation.id,
    };
    return true;
  }

  private async resolveLeaf(
    tenantId: string,
    userId: string,
    capabilities: readonly FinanceAdjustmentsCapability[],
  ): Promise<string | null> {
    const rows = await this.prisma.user_roles.findMany({
      where: { tenant_id: tenantId, user_id: userId },
      select: { role: true, organization_id: true },
      take: 100,
    });
    const leaves = new Set<string>();
    for (const row of rows) {
      if (!row.organization_id) continue;
      const granted = financeAdjustmentsCapabilitiesForRole(row.role);
      if (capabilities.some((c) => granted.includes(c))) {
        leaves.add(row.organization_id);
      }
    }
    return leaves.size === 1 ? [...leaves][0] : null;
  }

  private forbidden(): DomainException {
    return new DomainException(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
      'Not permitted',
    );
  }

  private deny(operationId: string, reason: string): void {
    this.logger.warn(
      JSON.stringify({ event: 'finance.access.denied', operationId, reason }),
    );
  }
}
