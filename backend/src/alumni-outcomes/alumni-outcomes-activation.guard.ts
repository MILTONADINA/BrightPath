import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AlumniOutcomesCapability,
  rolesHoldAlumniOutcomesCapability,
} from '../common/capabilities/alumni-outcomes.capabilities';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { isAdmittedBySchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  AlumniOutcomesRowId,
  rowActivationBlockers,
} from './alumni-outcomes-register';
import { recordAlumniOutcomesSignal } from './alumni-outcomes-scope.helper';

export const ALUMNI_OUTCOMES_OPERATION_KEY = 'alumniOutcomesOperation';

export interface AlumniOutcomesOperation {
  row: AlumniOutcomesRowId;
  capability: AlumniOutcomesCapability;
}

/** Binds a route to its register row and the capability it needs. */
export const AlumniOutcomesOperation = (operation: AlumniOutcomesOperation) =>
  SetMetadata(ALUMNI_OUTCOMES_OPERATION_KEY, operation);

/**
 * FR-016 / FR-012: an operation whose register row still carries a PENDING
 * BP_GLOBAL_AC cell is not admitted in any profile, so it answers the single
 * registered disabled-operation response (O-53-4: 404
 * RELEASE.OPERATION.DISABLED) BEFORE any domain read. Only an admitted row
 * reaches the capability check, which is deny-by-default (OWNER-GRANT-001).
 * A route that forgot its metadata is refused too: absence is never admission.
 */
@Injectable()
export class AlumniOutcomesActivationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<
      AlumniOutcomesOperation | undefined
    >(ALUMNI_OUTCOMES_OPERATION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!operation || rowActivationBlockers(operation.row).length > 0) {
      recordAlumniOutcomesSignal(
        'alumni_operation_disabled_total',
        operation?.row ?? 'UNBOUND',
      );
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available in the active release.',
      );
    }
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    // A stored named grant already admitted this request at its own school
    // (RolesGuard's grant door); no role label is asked for (BM-242 EV-1).
    if (isAdmittedBySchoolGrant(request)) return true;
    const roles = (request.authorizedRoles ?? []).map(String);
    if (!rolesHoldAlumniOutcomesCapability(roles, operation.capability)) {
      recordAlumniOutcomesSignal(
        'alumni_capability_denied_total',
        operation.capability,
      );
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'Operation not permitted.',
      );
    }
    return true;
  }
}
