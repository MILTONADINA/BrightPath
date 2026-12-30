import { ADMISSION_RECEIPT_JSON_SCHEMA } from './admission-receipt.schema';
import {
  assertSupportedSchema,
  SchemaViolation,
  validateJsonSchema,
} from './json-schema-subset';
import { PROFILE_MANIFEST_JSON_SCHEMA } from './profile-manifest.schema';
import { RELEASE_MANIFEST_JSON_SCHEMA } from './release-manifest.schema';

/**
 * Feature 39 FR-004: the three release-control machine schemas and their
 * validators. Every schema is checked at module load to use only keywords the
 * validator enforces, so a schema edit cannot silently stop being enforced.
 */
export const RELEASE_CONTROL_SCHEMAS = {
  release_manifest: RELEASE_MANIFEST_JSON_SCHEMA,
  profile_manifest: PROFILE_MANIFEST_JSON_SCHEMA,
  admission_receipt: ADMISSION_RECEIPT_JSON_SCHEMA,
} as const;

export type ReleaseControlSchemaName = keyof typeof RELEASE_CONTROL_SCHEMAS;

for (const schema of Object.values(RELEASE_CONTROL_SCHEMAS))
  assertSupportedSchema(schema);

export function validateReleaseControlDocument(
  name: ReleaseControlSchemaName,
  value: unknown,
): SchemaViolation[] {
  return validateJsonSchema(RELEASE_CONTROL_SCHEMAS[name], value);
}

export function releaseManifestSchemaViolations(
  value: unknown,
): SchemaViolation[] {
  return validateReleaseControlDocument('release_manifest', value);
}

export type { SchemaViolation } from './json-schema-subset';
