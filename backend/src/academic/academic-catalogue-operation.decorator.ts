import { SetMetadata } from '@nestjs/common';
import type { AcademicCatalogueOperationId } from '../common/capabilities/academic-structure.capabilities';

/** Metadata key holding a route's proposed catalogue operation id (FR-007). */
export const ACADEMIC_CATALOGUE_OPERATION_KEY = 'academic:catalogue-operation';

/**
 * Binds one academic-structure route to its proposed catalogue operation id (working id; LB-09
 * assigns the final one). AcademicCatalogueOperationGuard is the FIRST controller-level guard of
 * every academic-structure controller, so it refuses a non-admitted (or unbound) operation before
 * authentication, role lookup, pipes, interceptors and any domain read.
 */
export const AcademicCatalogueOperation = (
  operationId: AcademicCatalogueOperationId,
): MethodDecorator =>
  SetMetadata(ACADEMIC_CATALOGUE_OPERATION_KEY, operationId);
