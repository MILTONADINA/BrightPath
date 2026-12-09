import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import {
  readGenerationRows,
  snapshotFromRows,
  type AuthoritySnapshot,
} from '../tenancy-lifecycle/authority-generation.helper';
import { FINANCE_ADJUSTMENTS_LIST_A } from '../auth/role-grants/role-grant-module-adapters';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
  type FinanceAdjustmentsOperationId,
} from './finance-adjustments.catalogue';
import {
  financeAdjustmentsProfileAdmission,
  type FinanceAdjustmentsProfileAdmission,
} from './finance-adjustments-profile-admission';
import { legacyFinanceWritersDisposed } from './finance-legacy-writers.inventory';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  adr007AdmittedFinanceOperation,
  type Adr007FinanceRequest,
} from './finance-adjustments-adr007-admission.helper';

export const FINANCE_ADJUSTMENTS_OPERATION_KEY = 'financeAdjustmentsOperation';

/** Bind a handler to its catalogue operation (admission + capability). */
export const FinanceAdjustmentsOperation = (
  id: FinanceAdjustmentsOperationId,
) => SetMetadata(FINANCE_ADJUSTMENTS_OPERATION_KEY, id);

/** Server-derived principal: never taken from the request body or query. */
export interface FinanceAdjustmentsPrincipal {
  tenantId: string;
  organizationId: string;
  actorId: string;
  operationId: string;
  /** Server-only admission stamp; required by the manual settlement effect fence. */
  authoritySnapshot?: AuthoritySnapshot;
}

export type FinanceAdjustmentsRequest = {
  user?: {
    sub?: string;
    tenant_id?: string;
    actorSub?: string;
    impersonationSessionId?: string;
  };
  financeAdjustmentsPrincipal?: FinanceAdjustmentsPrincipal;
  authoritySnapshot?: AuthoritySnapshot;
} & Adr007FinanceRequest;

/**
 * FR-005 / FR-001 boundary for every feature-18 route.
 *
 * 1. Admission: the operation is resolved against the one startup release
 *    admission set (the signed staging profile manifest, ADR-007 section 2a),
 *    specifically its `finance` subset — the closed list-A register-backed
 *    allow-list both finance features share. An operation that profile does not
 *    admit, or whose register row still has a PENDING cell without a signed
 *    override, answers the single registered `404 RELEASE.OPERATION.DISABLED`
 *    before any domain read. A release-restricted runtime never reaches this
 *    guard with a staging policy: the loader refuses to boot it (INV-AUTHZ-045).
 *    There the admission term is the ADR-007 decision on the request instead
 *    (finance-adjustments-adr007-admission.helper.ts); the PENDING-cell and
 *    legacy-writer checks still deny in both runtimes.
 * 2. Principal: tenant and actor come from the verified JWT principal; the
 *    leaf school (ADR-006) is the one school where the actor holds a CURRENT
 *    role grant (OWNER-GRANT-001, grant store only; no user_roles label is
 *    read) for one of the operation's list A capabilities. An operation with
 *    no list A capability is denied; more than one school is ambiguous and
 *    denied. Preparer and approver are separate capabilities (LB-07).
 * 3. Denials are logged with the operation id and a reason code only: no
 *    tenant, school, actor, resource id or payload (FR-001, FR-004).
 */
@Injectable()
export class FinanceAdjustmentsAdmissionGuard implements CanActivate {
  private readonly logger = new Logger('FinanceAdjustmentsDenial');
  /** One resolution per process; the admission set is immutable after startup. */
  private readonly admission: FinanceAdjustmentsProfileAdmission;

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {
    this.admission = financeAdjustmentsProfileAdmission(release.finance);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const id = this.reflector.get<string>(
      FINANCE_ADJUSTMENTS_OPERATION_KEY,
      context.getHandler(),
    );
    const operation = isReleaseRestrictedRuntime(process.env)
      ? adr007AdmittedFinanceOperation(
          id,
          context.switchToHttp().getRequest<FinanceAdjustmentsRequest>(),
        )
      : id
        ? findFinanceAdjustmentsOperation(id, this.admission)
        : undefined;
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
    // Grants are never read for an impersonated subject (FR-016): impersonating
    // a preparer then an approver would otherwise defeat preparer != approver.
    if (isImpersonatedRequest(req)) {
      this.deny(operation.id, 'impersonation');
      throw this.forbidden();
    }
    if (!actorId || !tenantId) {
      this.deny(operation.id, 'no_principal');
      throw this.forbidden();
    }
    // Capture before capability resolution, never after the effect has started.
    const authoritySnapshot =
      operation.id === 'finance.settlement.record_manual'
        ? (req.authoritySnapshot ??
          snapshotFromRows(
            tenantId,
            actorId,
            await readGenerationRows(this.prisma, tenantId, actorId),
          ))
        : undefined;
    const organizationId = await this.resolveLeaf(
      tenantId,
      actorId,
      operation.id,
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
      ...(authoritySnapshot ? { authoritySnapshot } : {}),
    };
    return true;
  }

  private async resolveLeaf(
    tenantId: string,
    userId: string,
    operationId: string,
  ): Promise<string | null> {
    const capabilities = FINANCE_ADJUSTMENTS_LIST_A[operationId] ?? [];
    if (capabilities.length === 0) return null;
    const leaves = grantSchools(
      await schoolCapabilityGrants(this.prisma, {
        tenantId,
        principalId: userId,
        capabilities,
      }),
    );
    return leaves.length === 1 ? leaves[0] : null;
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
