import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  academicCodeLockAdmits,
  isAcademicCatalogueOperationId,
} from '../common/capabilities/academic-structure.capabilities';
import {
  isReleaseRestrictedRuntime,
  releaseAuthorityUnavailable,
} from '../common/guards/release-admission.guard';
import { releaseTermAdmits } from '../release-authority/runtime-operation-admission.helper';
import { ACADEMIC_CATALOGUE_OPERATION_KEY } from './academic-catalogue-operation.decorator';
import { academicRowActivatable } from './academic-structure-applicability';
import type { AcademicCatalogueOperationId } from '../common/capabilities/academic-structure.capabilities';

/**
 * BPA-ACADEMIC-STRUCTURE FR-007 (BP-RELEASE-AC-001): an academic-structure operation is reachable
 * only through its catalogue operation id, and only when the active release profile admits it.
 *
 * - An unbound route, or one bound to an unknown id, is never admitted (any runtime).
 * - In a release-restricted runtime (deployment, Vercel, or a NODE_ENV that is not exactly
 *   development/test; the same predicate as ReleaseAdmissionGuard) the signed ADR-007 manifest
 *   decides through the single runtime term (INV-AUTHZ-190): the operation passes only when the
 *   ADR-007 decision on the request names this route. No static list admits it. Two deny-only
 *   terms stay there: a PENDING FR-008 register cell of the operation's row refuses
 *   (academic-structure-applicability.ts), and so does the reviewed LB-07-ACADEMIC code lock
 *   (FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS, empty) until the CTO decides whether
 *   the manifest alone may admit academic operations.
 * - Explicit development/test runtimes admit bound operations, exactly as ReleaseAdmissionGuard
 *   does. There is no environment switch that can admit a route in a deployment.
 * The refusal is the single registered disabled-operation response (503
 * RELEASE_AUTHORITY_UNAVAILABLE) and is raised before any domain read.
 */
@Injectable()
export class AcademicCatalogueOperationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.get<unknown>(
      ACADEMIC_CATALOGUE_OPERATION_KEY,
      context.getHandler(),
    );
    if (!isAcademicCatalogueOperationId(operation)) {
      throw releaseAuthorityUnavailable();
    }
    if (
      isAcademicOperationAdmitted(process.env, context) &&
      academicCellsAdmit(operation, process.env) &&
      academicLockAdmits(operation, process.env)
    )
      return true;
    throw releaseAuthorityUnavailable();
  }
}

/** Exported for exhaustive admission tests: the single runtime term (INV-AUTHZ-190). */
export function isAcademicOperationAdmitted(
  environment: Readonly<Record<string, string | undefined>>,
  context?: ExecutionContext,
): boolean {
  return releaseTermAdmits(context, () => true, environment);
}

/** FR-008: in a release-restricted runtime a PENDING register cell refuses (deny-only). */
export function academicCellsAdmit(
  operation: AcademicCatalogueOperationId,
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return (
    !isReleaseRestrictedRuntime(environment) ||
    academicRowActivatable(operation)
  );
}

/** LB-07-ACADEMIC: in a release-restricted runtime the reviewed code lock refuses (deny-only). */
export function academicLockAdmits(
  operation: AcademicCatalogueOperationId,
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return (
    !isReleaseRestrictedRuntime(environment) ||
    academicCodeLockAdmits(operation)
  );
}
