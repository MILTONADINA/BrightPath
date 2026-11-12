import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiExcludeEndpoint, ApiOperation } from '@nestjs/swagger';
import {
  HR_PROTOTYPE_OPERATION_KEY,
  hrPrototypeOperationById,
  isHrPrototypeOperationAdmitted,
} from './hr-prototype-containment.catalogue';

/**
 * Marks a handler as a catalogued prototype HR/payroll operation (feature-16
 * FR-001). The guard denies it with 404 unless the id is admitted. The route is
 * excluded from OpenAPI so it is not advertised; the catalogue summary is kept
 * on the exclusion for when an owner admits the operation.
 */
export function HrPrototypeContained(operationId: string) {
  return applyDecorators(
    SetMetadata(HR_PROTOTYPE_OPERATION_KEY, operationId),
    UseGuards(HrPrototypeContainmentGuard),
    ApiExcludeEndpoint(),
    ApiOperation({ summary: hrPrototypeOperationById(operationId).summary }),
  );
}

/**
 * Deny-by-default containment for prototype HR/payroll handlers. Handlers with
 * no catalogued id pass through untouched. The denial logs only the operation
 * id, never the request payload or identifiers.
 */
@Injectable()
export class HrPrototypeContainmentGuard implements CanActivate {
  private readonly logger = new Logger(HrPrototypeContainmentGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.get<string | undefined>(
      HR_PROTOTYPE_OPERATION_KEY,
      context.getHandler(),
    );
    if (!operationId || isHrPrototypeOperationAdmitted(operationId)) {
      return true;
    }
    this.logger.warn(
      `HR prototype operation denied by containment: ${operationId}`,
    );
    throw new NotFoundException();
  }
}
