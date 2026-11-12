import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { DepartmentCapability } from '../common/capabilities/department-policy.capabilities';
import { familyOperationDisabled } from '../common/guards/department-family-operation.guard';
import { RequireDepartmentCapability } from './department-capability.guard';
import {
  DEPARTMENT_OPERATION_KEY,
  departmentOperationAdmitted,
  type DepartmentOperationId,
} from './department-release-profile.helper';

export { DEPARTMENT_OPERATION_KEY };

/**
 * Injection token for the runtime environment the guard decides against. Not
 * bound in the application, so the guard reads `process.env`; tests bind a
 * fixed environment instead of mutating the process.
 */
export const DEPARTMENT_RUNTIME_ENVIRONMENT = 'DEPARTMENT_RUNTIME_ENVIRONMENT';

type RuntimeEnvironment = Readonly<Record<string, string | undefined>>;

/** Tags a handler with its `/departments` operation id (FR-003). */
export const DepartmentOperation = (operationId: DepartmentOperationId) =>
  SetMetadata(DEPARTMENT_OPERATION_KEY, operationId);

/**
 * One department route: its release-profile operation id (FR-003) and the one
 * capability it needs at the caller's leaf (FR-002). Both are always declared
 * together, so no handler can carry a capability without an operation id.
 */
export const DepartmentRoute = (
  operationId: DepartmentOperationId,
  capability: DepartmentCapability,
) =>
  applyDecorators(
    DepartmentOperation(operationId),
    RequireDepartmentCapability(capability),
  );

/**
 * Feature 13 FR-003 (LB-06-F15, O-13-1, O-53-4): defence in depth for a
 * compiled-in `/departments` handler. In a release-restricted runtime the
 * controller is normally not registered at all; if it ever is, every handler
 * whose operation the release profile does not list as ENABLED answers the one
 * registered disabled-operation response (`404 RELEASE.OPERATION.DISABLED`,
 * byte-identical for every operation) before authentication, capability
 * lookup or any domain read. An untagged handler is never admitted there.
 * Development and test runtimes pass through to the capability guard.
 */
@Injectable()
export class DepartmentReleaseProfileGuard implements CanActivate {
  private readonly logger = new Logger(DepartmentReleaseProfileGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(DEPARTMENT_RUNTIME_ENVIRONMENT)
    private readonly environment?: RuntimeEnvironment,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.get<DepartmentOperationId | undefined>(
      DEPARTMENT_OPERATION_KEY,
      context.getHandler(),
    );
    if (departmentOperationAdmitted(operationId, this.runtime())) return true;
    // Operation id and reason category only: no caller, tenant or target id.
    this.logger.warn(
      `department operation disabled: ${operationId ?? 'undeclared'} reason=RELEASE_OPERATION_DISABLED`,
    );
    throw familyOperationDisabled();
  }

  private runtime(): RuntimeEnvironment {
    return this.environment ?? process.env;
  }
}
