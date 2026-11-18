import type { OpenAPIObject } from '@nestjs/swagger';

/**
 * Named component for the literal 'none' arm of
 * OfflineRecoveryBoundaryDto.offline_capable_portion. An inline enum inside a
 * oneOf has no generated Dart class (dart-dio emits an undefined OneOf0Enum),
 * so the arm is published as a named enum schema; the wire value is unchanged.
 */
export const OFFLINE_RECOVERY_NONE_PORTION_SCHEMA =
  'OfflineRecoveryNonePortion';

export function applyOfflineRecoverySchemas(
  document: OpenAPIObject,
): OpenAPIObject {
  document.components ??= {};
  document.components.schemas ??= {};
  document.components.schemas[OFFLINE_RECOVERY_NONE_PORTION_SCHEMA] = {
    type: 'string',
    description:
      'The profile has no offline-capable portion (OfflineRecoveryBoundaryDto.offline_capable_portion).',
    enum: ['none'],
  };
  return document;
}
