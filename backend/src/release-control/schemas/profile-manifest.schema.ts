import type { JsonSchema } from './json-schema-subset';

/**
 * Feature 39 FR-004: machine schema of an admitted profile manifest record
 * (the minimised, append-only `release_profile_manifests` projection; the
 * manifest body itself is never stored). Control-plane class: no tenant
 * column, the tenant set is data the admission bound and verified.
 *
 * A lifecycle `state` column is named in the spec's data model but its value
 * set is not specified anywhere, so it is not part of this schema (open
 * question recorded with the integrator notes).
 */
export const PROFILE_MANIFEST_JSON_SCHEMA: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:brightpath:release-control:profile-manifest:v0-test',
  title: 'BrightPath admitted profile manifest record (test identities only)',
  type: 'object',
  additionalProperties: false,
  required: [
    'manifest_id',
    'generation',
    'artifact_manifest_id',
    'catalogue_digest',
    'signer_set',
    'tenant_ids',
    'operation_ids',
    'effective_from',
    'effective_to',
    'supersedes',
    'manifest_digest',
  ],
  properties: {
    manifest_id: {
      type: 'string',
      minLength: 1,
      maxLength: 120,
      pattern: '^[A-Za-z0-9._:-]+$',
    },
    generation: { type: 'integer', minimum: 0, maximum: 2147483647 },
    artifact_manifest_id: { type: 'string', minLength: 1, maxLength: 200 },
    catalogue_digest: { type: 'string', minLength: 1, maxLength: 200 },
    signer_set: {
      type: 'array',
      minItems: 1,
      maxItems: 16,
      uniqueItems: true,
      items: { type: 'string', minLength: 1, maxLength: 120 },
    },
    tenant_ids: {
      type: 'array',
      minItems: 1,
      maxItems: 1000,
      uniqueItems: true,
      items: { type: 'string', minLength: 1, maxLength: 64 },
    },
    operation_ids: {
      type: 'array',
      maxItems: 5000,
      uniqueItems: true,
      items: {
        type: 'string',
        minLength: 1,
        maxLength: 160,
        pattern: '^[A-Za-z0-9._:-]+$',
      },
    },
    effective_from: { type: 'string', format: 'date-time' },
    effective_to: { type: 'string', format: 'date-time' },
    supersedes: { type: ['string', 'null'], maxLength: 120 },
    /** sha256 hex of the canonical manifest (manifestDigestOf). */
    manifest_digest: { type: 'string', pattern: '^[0-9a-f]{64}$' },
  },
};
