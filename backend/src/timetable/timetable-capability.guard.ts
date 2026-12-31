import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { secondFactorProven } from '../auth/role-grants/stored-school-capability.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';
import {
  roleHoldsTimetableCapability,
  TIMETABLE_CAPABILITY_GRANTS_TOKEN,
  type TimetableCapability,
  type TimetableCapabilityGrants,
} from '../common/capabilities/timetable.capabilities';

export const TIMETABLE_CAPABILITY_KEY = 'timetable_capability';

/**
 * Declares the one capability a timetable route requires, and opens RolesGuard's
 * school-grant door for it so a holder with no role row reaches this guard.
 */
export const RequireTimetableCapability = (capability: TimetableCapability) =>
  applyDecorators(
    SetMetadata(TIMETABLE_CAPABILITY_KEY, capability),
    AdmitsSchoolGrant(capability),
  );

/**
 * Roles whose assignment rows RolesGuard may evaluate for the new timetable routes.
 * This list only lets the guard build the caller's school scope; it grants nothing:
 * authority is the capability grant table (deny by default, OWNER-GRANT-001).
 */
export const TIMETABLE_CAPABILITY_CANDIDATE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.TEACHER,
] as const;

/**
 * Runs after RolesGuard. Allows the request only when one of the caller's
 * route-authorizing assignment rows holds the route's capability (the shipped
 * table holds none), or else a stored school grant of exactly that capability
 * does (FR-022), and narrows the school scope to those schools. A route without
 * a declared capability is refused (fail closed). Denials are logged without
 * payloads.
 */
@Injectable()
export class TimetableCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(TimetableCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(TIMETABLE_CAPABILITY_GRANTS_TOKEN)
    private readonly grants: TimetableCapabilityGrants,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<
      TimetableCapability | undefined
    >(TIMETABLE_CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const granted = capability
      ? (request.authorizedRoleRows ?? []).filter((row) =>
          roleHoldsTimetableCapability(this.grants, capability, row.role),
        )
      : [];
    if (capability && granted.length > 0) {
      request.organizationScope = scopeFromRoleRows(granted);
      return true;
    }
    if (capability && this.prisma) {
      return this.admitByStoredGrant(this.prisma, request, capability);
    }
    return this.refuse(capability);
  }

  /** Refuses support sessions; a missing second factor asks for step-up. */
  private async admitByStoredGrant(
    prisma: PrismaService,
    request: RoleScopedRequest,
    capability: TimetableCapability,
  ): Promise<boolean> {
    const principalId = requestGrantPrincipalId(request);
    const tenantId = requireTenantId(request.user?.tenant_id);
    const schools = await schoolsHolding(
      tenantId,
      principalId,
      capability,
      new Date(),
      prisma,
      secondFactorProven(request),
    );
    if (schools.length === 0) return this.refuse(capability);
    request.tenantId = tenantId;
    request.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }

  private refuse(capability: TimetableCapability | undefined): never {
    this.logger.warn(
      `timetable capability denied: ${capability ?? 'undeclared'}`,
    );
    throw new DomainException(
      ErrorCode.TIMETABLE_CAPABILITY_DENIED,
      'This operation is not available to your assignment',
    );
  }
}
