import { isDeepStrictEqual } from 'node:util';
import { ADMISSIONS_PUBLICATION_OPERATIONS } from '../common/capabilities/admissions.capabilities';
import {
  PRINCIPAL_OPERATION_METADATA,
  type PrincipalOperationMetadata,
} from '../common/capabilities/principal-capabilities.capabilities';

/**
 * Feature 04 (FR-022): the admissions publisher operations, added to the shared
 * grant metadata registry (PRINCIPAL_OPERATION_METADATA). Describing them issues
 * no grant: they are not delegable, and publishing itself is admitted only by a
 * school-named approver grant. An entry that already differs is refused, so two
 * definitions of one operation can never silently replace each other.
 */
export function composeWaveJGrantMetadata(
  registry: Record<
    string,
    PrincipalOperationMetadata | undefined
  > = PRINCIPAL_OPERATION_METADATA,
): void {
  for (const [id, metadata] of Object.entries(
    ADMISSIONS_PUBLICATION_OPERATIONS,
  )) {
    const current = registry[id];
    if (current && !isDeepStrictEqual(current, metadata))
      throw new Error(`conflicting grant metadata for ${id}`);
    registry[id] = metadata;
  }
}
