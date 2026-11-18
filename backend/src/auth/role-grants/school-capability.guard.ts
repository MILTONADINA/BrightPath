import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import type { RoleCapability } from './first-school-role.catalogue';
import {
  grantSchools,
  schoolCapabilityGrants,
  type SchoolCapabilityGrant,
} from './school-capability-grants.helper';

export const SCHOOL_CAPABILITY_KEY = 'schoolGrantCapability';

/**
 * Declares the list A capability (or capabilities, any one suffices) a handler
 * needs. The decision comes from the role-grant store (OWNER-GRANT-001), never
 * from a user_roles label.
 */
export const SchoolCapability = (...capabilities: RoleCapability[]) =>
  SetMetadata(SCHOOL_CAPABILITY_KEY, capabilities);

/** Request fields this guard attaches for the handler and its services. */
export interface SchoolCapabilityRequest {
  user?: { sub?: string | null; tenant_id?: string | null };
  tenantId?: string;
  organizationScope?: ActorOrganizationScope;
  schoolCapabilityGrants?: readonly SchoolCapabilityGrant[];
}

/**
 * Admits a request only when the principal holds a CURRENT role grant at one
 * or more leaf schools of the request tenant whose closed catalogue entry
 * contains a declared capability. The request school scope becomes exactly
 * those schools (a grant in one school never reaches a sibling). A handler
 * that declares no capability is refused (fail closed). Liveness (disabled
 * profile, revoked session, inactive tenant) is enforced at authentication.
 * The refusal log line carries the capability id only (INV-SEC-005).
 */
@Injectable()
export class SchoolCapabilityGuard implements CanActivate {
  private readonly logger = new Logger('authz.grant.denied');

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const needed =
      this.reflector.getAllAndOverride<RoleCapability[] | undefined>(
        SCHOOL_CAPABILITY_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const grants =
      needed.length > 0
        ? await schoolCapabilityGrants(this.prisma, {
            tenantId,
            principalId: actorId,
            capabilities: needed,
          })
        : [];
    if (grants.length === 0) {
      this.logger.warn(`denied capability=${needed.join('|') || 'undeclared'}`);
      throw new ForbiddenException('The capability for this operation is not granted.');
    }
    req.tenantId = tenantId;
    req.schoolCapabilityGrants = Object.freeze([...grants]);
    req.organizationScope = { tenantWide: false, organizationIds: grantSchools(grants) };
    return true;
  }
}
