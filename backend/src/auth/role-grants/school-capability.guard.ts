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
import { requestGrantPrincipalId } from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from '../relationship-authorized-organization.decorator';
import type { RoleCapability } from './first-school-role.catalogue';
import {
  grantSchools,
  type SchoolCapabilityGrant,
} from './school-capability-grants.helper';
import { requestSchoolCapabilityGrants } from './request-school-capability-grants.helper';
import {
  assertNamedSchoolsGranted,
  assertNoSuppliedTenantMismatch,
} from './school-capability-scope.helper';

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
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, unknown>;
  body?: unknown;
  params?: Record<string, string>;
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
 * An impersonated request is refused (grants are never read for the
 * impersonated subject); a supplied tenant that differs from the session
 * tenant, or a named school outside the granted schools, is refused.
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
    let actorId: string;
    try {
      actorId = requestGrantPrincipalId(req);
    } catch (error) {
      this.logger.warn(
        `denied capability=${needed.join('|') || 'undeclared'} reason=impersonation`,
      );
      throw error;
    }
    const tenantId = requireTenantId(req.user?.tenant_id);
    assertNoSuppliedTenantMismatch(
      req as never,
      tenantId,
      actorId,
      this.logger,
    );
    const grants =
      needed.length > 0
        ? await requestSchoolCapabilityGrants(this.prisma, req, {
            tenantId,
            principalId: actorId,
            capabilities: needed,
          })
        : [];
    if (grants.length === 0) {
      this.logger.warn(`denied capability=${needed.join('|') || 'undeclared'}`);
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    const schools = grantSchools(grants);
    await assertNamedSchoolsGranted(
      this.prisma,
      req as never,
      {
        tenantId,
        principalId: actorId,
        grantedSchools: schools,
        relationshipAuthorizedParams:
          this.reflector.getAllAndOverride<string[] | undefined>(
            RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY,
            [context.getHandler(), context.getClass()],
          ) ?? [],
      },
      this.logger,
    );
    req.tenantId = tenantId;
    req.schoolCapabilityGrants = Object.freeze([...grants]);
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
