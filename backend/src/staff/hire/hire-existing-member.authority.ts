import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  isLiveOperatorProfile,
  liveSchoolRoleGrants,
  type RoleGrantClient,
} from '../../auth/role-grants/role-grant.resolver';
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

export type HiringClient = RoleGrantClient &
  Pick<Prisma.TransactionClient, 'organizations' | 'profiles'>;

/** The one statement of who is admitted to hire: this role grant at that school. */
export const HIRING_ROLES = ['school_administrator'] as const;

const refused = () => {
  new Logger('StaffHire').warn('staff_hire_denied_total');
  return new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
};

/**
 * D17-HIRE-001: the actor holds a live school administrator role grant at this
 * active school of the tenant. A role label is never read. The guard and the
 * staging publication (feature 41 FR-009d) both ask this.
 */
export async function holdsHiringAuthority(
  client: HiringClient,
  scope: HiringScope,
): Promise<boolean> {
  const school = await client.organizations.findFirst({
    where: {
      id: scope.organizationId,
      tenant_id: scope.tenantId,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    select: { id: true },
  });
  const actor = await client.profiles.findFirst({
    where: { id: scope.actorId, tenant_id: scope.tenantId },
    select: { status: true, archived_at: true },
  });
  if (!school || !isLiveOperatorProfile(actor)) return false;
  const grants = await liveSchoolRoleGrants(client, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    principalId: scope.actorId,
    roles: HIRING_ROLES,
    now: new Date(),
  });
  return grants.length > 0;
}

export async function requireHiringAdministrator(
  client: HiringClient,
  scope: HiringScope,
): Promise<void> {
  if (!(await holdsHiringAuthority(client, scope))) throw refused();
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
