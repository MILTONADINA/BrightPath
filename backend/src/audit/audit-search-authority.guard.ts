import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { livePlatformRoleGrants } from '../auth/role-grants/role-grant.resolver';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';

export const AUDIT_SEARCH_CAPABILITY = 'BP-AUDIT-SEARCH-001' as const;

/** Request field this guard attaches: true only for the platform-operator lane. */
export interface AuditSearchAuthorityRequest extends SchoolCapabilityRequest {
  auditSearchOperator?: boolean;
}

/**
 * Feature 37 BP-AUDIT-SEARCH-001 under OWNER-GRANT-001: the two audit-search
 * lanes come from the role-grant store, never from a user_roles label.
 *
 * - A principal with a tenant is admitted exactly as SchoolCapabilityGuard
 *   admits it for BP-AUDIT-SEARCH-001: a CURRENT school grant whose catalogue
 *   entry holds the capability, scope narrowed to the granted schools, a
 *   supplied tenant that differs from the session tenant refused.
 * - A tenantless principal is the platform-operator lane only when it holds a
 *   CURRENT PLATFORM operator grant (revocations and profile liveness
 *   honoured) whose catalogue entry holds the capability. Its supplied
 *   tenant_id is a declared resource target; the service returns
 *   control-plane facts only (LB-06-F09).
 * - Impersonated requests are refused in both lanes; a refusal log line names
 *   the capability and lane only (INV-SEC-005).
 */
@Injectable()
export class AuditSearchAuthorityGuard extends SchoolCapabilityGuard {
  private readonly laneLogger = new Logger('authz.grant.denied');

  constructor(
    reflector: Reflector,
    private readonly db: PrismaService,
  ) {
    super(reflector, db);
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<AuditSearchAuthorityRequest>();
    req.auditSearchOperator = false;
    if (req.user?.tenant_id) return super.canActivate(context);

    let actorId: string;
    try {
      actorId = requestGrantPrincipalId(req);
    } catch (error) {
      this.laneLogger.warn(
        `denied capability=${AUDIT_SEARCH_CAPABILITY} lane=platform reason=impersonation`,
      );
      throw error;
    }
    const operatorHolds = (
      ROLE_CAPABILITIES.platform_operator as readonly string[]
    ).includes(AUDIT_SEARCH_CAPABILITY);
    const grants = operatorHolds
      ? await livePlatformRoleGrants(this.db, {
          principalId: actorId,
          now: new Date(),
        })
      : [];
    if (grants.length === 0) {
      this.laneLogger.warn(
        `denied capability=${AUDIT_SEARCH_CAPABILITY} lane=platform`,
      );
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    req.auditSearchOperator = true;
    req.organizationScope = undefined;
    return true;
  }
}
