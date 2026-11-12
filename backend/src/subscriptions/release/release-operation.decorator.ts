import { SetMetadata } from '@nestjs/common';

export const CATALOGUE_OPERATION_KEY = 'catalogue_operation_id';

/**
 * Feature 93 (FR-002/FR-003): binds a handler to its exact
 * catalogue_operation_id. ReleaseOperationGuard denies the handler unless the
 * active release profile admits that exact id.
 */
export const CatalogueOperation = (operationId: string) =>
  SetMetadata(CATALOGUE_OPERATION_KEY, operationId);
