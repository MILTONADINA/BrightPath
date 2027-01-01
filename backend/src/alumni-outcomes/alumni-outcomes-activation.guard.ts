import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOutcomesCapability } from '../common/capabilities/alumni-outcomes.capabilities';
import { StoredSchoolCapability } from '../auth/role-grants/stored-school-capability.guard';
import { isSchoolCapability } from '../auth/role-grants/school-capability.catalogue';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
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

/**
 * Binds a route to its register row and to the one stored school capability
 * StoredSchoolCapabilityGuard asks for it. A role label is never read; an id
 * the school-capability catalogue does not list is held by nobody.
 */
export const AlumniOutcomesOperation = (operation: AlumniOutcomesOperation) =>
  applyDecorators(
    SetMetadata(ALUMNI_OUTCOMES_OPERATION_KEY, operation),
    StoredSchoolCapability(operation.capability),
  );

/**
 * FR-016 / FR-012: an operation whose register row still carries a PENDING
 * BP_GLOBAL_AC cell is not admitted in a release-restricted runtime, so it
 * answers the single registered disabled-operation response (O-53-4: 404
 * RELEASE.OPERATION.DISABLED) BEFORE any domain read. PROVISIONAL (feature 49
 * "Stored holders"): a runtime that is not release-restricted goes on to the
 * stored capability guard. An operation whose capability the school catalogue
 * does not list (retired and wire ids) and a route that forgot its metadata
 * are refused this way in every runtime: absence is never admission.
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
    if (
      !operation ||
      !isSchoolCapability(operation.capability) ||
      (rowActivationBlockers(operation.row).length > 0 &&
        isReleaseRestrictedRuntime(process.env))
    ) {
      recordAlumniOutcomesSignal(
        'alumni_operation_disabled_total',
        operation?.row ?? 'UNBOUND',
      );
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available in the active release.',
      );
    }
    return true;
  }
}
