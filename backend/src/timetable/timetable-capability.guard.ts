import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';
import {
  roleHoldsTimetableCapability,
  TIMETABLE_CAPABILITY_GRANTS_TOKEN,
  type TimetableCapability,
  type TimetableCapabilityGrants,
} from '../common/capabilities/timetable.capabilities';

export const TIMETABLE_CAPABILITY_KEY = 'timetable_capability';

/** Declares the one capability a timetable route requires. */
export const RequireTimetableCapability = (capability: TimetableCapability) =>
  SetMetadata(TIMETABLE_CAPABILITY_KEY, capability);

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
 * route-authorizing assignment rows holds the route's capability, and narrows the
 * school scope to the schools of exactly those rows. A route without a declared
 * capability is refused (fail closed). Denials are logged without payloads.
 */
@Injectable()
export class TimetableCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(TimetableCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(TIMETABLE_CAPABILITY_GRANTS_TOKEN)
    private readonly grants: TimetableCapabilityGrants,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const capability = this.reflector.getAllAndOverride<
      TimetableCapability | undefined
    >(TIMETABLE_CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const granted = capability
      ? (request.authorizedRoleRows ?? []).filter((row) =>
          roleHoldsTimetableCapability(this.grants, capability, row.role),
        )
      : [];
    if (!capability || granted.length === 0) {
      this.logger.warn(
        `timetable capability denied: ${capability ?? 'undeclared'}`,
      );
      throw new DomainException(
        ErrorCode.TIMETABLE_CAPABILITY_DENIED,
        'This operation is not available to your assignment',
      );
    }
    request.organizationScope = scopeFromRoleRows(granted);
    return true;
  }
}
