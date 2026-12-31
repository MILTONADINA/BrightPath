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
import type { Request } from 'express';
import type { DepartmentCapability } from '../common/capabilities/department-policy.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import type { DepartmentLeafScope } from './department-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { writeDepartmentDenialAudit } from './department-audit.helper';
import { DEPARTMENT_OPERATION_KEY } from './department-release-profile.helper';

export const DEPARTMENT_CAPABILITY_KEY = 'department:capability';
export const DEPARTMENT_CAPABILITY_GRANTS = 'DEPARTMENT_CAPABILITY_GRANTS';

/** Declares the one capability a department route needs (FR-002). */
export const RequireDepartmentCapability = (capability: DepartmentCapability) =>
  SetMetadata(DEPARTMENT_CAPABILITY_KEY, capability);

/** One capability grant at one school leaf (OWNER-GRANT-001). */
export interface DepartmentCapabilityGrant {
  capability: DepartmentCapability;
  /** The ADR-006 leaf. `null` is never a wildcard and grants nothing. */
  organization_id: string | null;
}

/**
 * Where grants come from (OWNER-GRANT-001). The module binds the stored named
 * school grants (Feature 30 FR-073); an impersonated request is refused.
 */
export interface DepartmentCapabilityGrantSource {
  grantsFor(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly DepartmentCapabilityGrant[]>;
}

export interface DepartmentScopedRequest extends Request {
  departmentScope?: DepartmentLeafScope;
}

/**
 * Feature 13 FR-002: authorize a department route by an explicit capability at
 * the caller's leaf scope, never by a role list, an `HOD` label, a
 * `hod_assignments` row or a department name. Deny-by-default: an undeclared
 * capability, no bound grant source, a principal without tenant and subject, or
 * no grant at a named leaf all refuse. On success the request carries the
 * leaves the capability was granted at, and every query predicates them.
 * Denials are logged by capability name only, never by caller or tenant id.
 */
@Injectable()
export class DepartmentCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(DepartmentCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(DEPARTMENT_CAPABILITY_GRANTS)
    private readonly grants?: DepartmentCapabilityGrantSource,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<DepartmentCapability | undefined>(
      DEPARTMENT_CAPABILITY_KEY,
      context.getHandler(),
    );
    const request = context
      .switchToHttp()
      .getRequest<DepartmentScopedRequest>();
    const tenantId = request.user?.tenant_id;
    const actorId = request.user?.sub;
    const organizationIds =
      required &&
      this.grants &&
      tenantId &&
      actorId &&
      !isImpersonatedRequest(request)
        ? leavesGranting(
            await this.grants.grantsFor(tenantId, actorId),
            required,
          )
        : [];
    if (required && tenantId && organizationIds.length > 0) {
      request.departmentScope = {
        tenantId,
        organizationIds,
        actorUserId: actorId,
      };
      return true;
    }
    const label = required ?? 'undeclared';
    this.logger.warn(`Department capability denied: ${label}`);
    // department.access.denied: operation and reason category only.
    await writeDepartmentDenialAudit(this.prisma, {
      tenantId,
      actorUserId: actorId,
      operationId:
        this.reflector.get<string | undefined>(
          DEPARTMENT_OPERATION_KEY,
          context.getHandler(),
        ) ?? label,
      reason: 'CAPABILITY_MISSING',
    });
    throw new DomainException(
      ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      'A department capability grant is required for this operation',
      { capability: label },
    );
  }
}

/** The distinct, explicitly scoped leaves at which `required` is granted. */
export function leavesGranting(
  grants: readonly DepartmentCapabilityGrant[],
  required: DepartmentCapability,
): string[] {
  const leaves = new Set<string>();
  for (const grant of grants) {
    if (grant.capability !== required) continue;
    if (typeof grant.organization_id !== 'string') continue;
    if (grant.organization_id.trim() === '') continue;
    leaves.add(grant.organization_id);
  }
  return [...leaves];
}
