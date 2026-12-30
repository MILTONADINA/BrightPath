import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  holdsSchoolRole,
  PENDING_SCHOOL_ADMISSIONS,
  type SchoolRoleClient,
} from '../../auth/role-grants/pending-route-admissions';
import {
  canonicalPersonId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../../auth/canonical-ids.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { isImpersonatedRequest } from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';

export interface HiringScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

export type HiringClient = SchoolRoleClient;

const refused = () => {
  new Logger('StaffHire').warn('staff_hire_denied_total');
  return new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
};

/**
 * D17-HIRE-001: the role grant the shared admissions table names, at this school.
 * The guard here and the publication (feature 41 FR-009d) both ask it.
 */
export async function requireHiringAdministrator(
  client: HiringClient,
  scope: HiringScope,
): Promise<void> {
  const role = PENDING_SCHOOL_ADMISSIONS.hire.role;
  if (!(await holdsSchoolRole(client, scope, role))) throw refused();
}

export type HiringRequest = {
  params: Record<string, string>;
  user?: {
    sub?: string;
    tenant_id?: string;
    actorSub?: string;
    impersonationSessionId?: string;
  };
  hiringScope?: HiringScope;
  organizationScope?: { tenantWide: boolean; organizationIds: string[] };
};

/** Authority first, then the session's provider-verified second factor. */
@Injectable()
export class HiringAdministratorGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<HiringRequest>();
    const { sub, tenant_id: tenant } = request.user ?? {};
    const school = request.params.organizationId;
    // Grants are read by subject: never lent to an impersonator.
    if (!sub || !tenant || !school || isImpersonatedRequest(request))
      throw refused();
    const scope = {
      tenantId: canonicalTenantId(tenant),
      organizationId: canonicalSchoolId(school),
      actorId: canonicalPersonId(sub),
    };
    await requireHiringAdministrator(this.prisma, scope);
    if (readSnapshot(request)?.assurance !== 'aal2')
      throw new ForbiddenException({ code: ErrorCode.AUTH_MFA_REQUIRED });
    request.hiringScope = scope;
    request.organizationScope = {
      tenantWide: false,
      organizationIds: [scope.organizationId],
    };
    return true;
  }
}
