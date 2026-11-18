import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS,
  isAcademicCatalogueOperationId,
  type AcademicCatalogueOperationId,
} from '../common/capabilities/academic-structure.capabilities';
import {
  isReleaseRestrictedRuntime,
  releaseAuthorityUnavailable,
} from '../common/guards/release-admission.guard';
import { ACADEMIC_CATALOGUE_OPERATION_KEY } from './academic-catalogue-operation.decorator';

/**
 * BPA-ACADEMIC-STRUCTURE FR-007 (BP-RELEASE-AC-001): an academic-structure operation is reachable
 * only through its catalogue operation id, and only when the active release profile admits it.
 *
 * - An unbound route, or one bound to an unknown id, is never admitted (any runtime).
 * - In a release-restricted runtime (deployment, Vercel, or a NODE_ENV that is not exactly
 *   development/test; the same predicate as ReleaseAdmissionGuard) only the static, reviewed
 *   admitted set passes. It is empty for FIRST_SCHOOL_PORTAL_V1 until LB-07-ACADEMIC.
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
    if (isAcademicOperationAdmitted(operation, process.env)) return true;
    throw releaseAuthorityUnavailable();
  }
}

/** Exported for exhaustive admission tests. */
export function isAcademicOperationAdmitted(
  operation: AcademicCatalogueOperationId,
  environment: Readonly<Record<string, string | undefined>>,
  admitted: ReadonlySet<AcademicCatalogueOperationId> = FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS,
): boolean {
  if (!isReleaseRestrictedRuntime(environment)) return true;
  return admitted.has(operation);
}
