import type { JsonSchema } from './json-schema-subset';

/**
 * Feature 39 FR-004 (BP-RELEASE-MANIFEST-001): machine schema of the signed
 * release manifest wire shape, version `bp.release-manifest/v0-test`.
 *
 * The schema fixes STRUCTURE (types, closed property sets, bounds). Semantic
 * defects (missing requirement, stale evidence, wrong tenant, bad signature,
 * self-chosen root, empty profile binding, ...) stay with their own typed
 * reasons in release-manifest-validation.helper.ts, so the schema deliberately
 * admits `trusted_root`, `bootstrap_exceptions`, empty profile bindings and an
 * empty signature list: the validator then refuses each with its own reason.
 *
 * ADR-007 is Proposed: only isolated TEST identities can pass the validator.
 * This schema carries no key material.
 */

const ID = {
  type: 'string',
  minLength: 1,
  maxLength: 120,
  pattern: '^[A-Za-z0-9._:-]+$',
} as const;
const OPERATION_ID = {
  type: 'string',
  minLength: 1,
  maxLength: 160,
  pattern: '^[A-Za-z0-9._:-]+$',
} as const;
const DIGEST = { type: 'string', minLength: 1, maxLength: 200 } as const;
const DATE_TIME = { type: 'string', format: 'date-time' } as const;
const BINDING_VALUE = { type: 'string', maxLength: 200 } as const;

/** Kept literally equal to RELEASE_MANIFEST_REQUIRED_FIELDS (asserted by the FR-004 spec). */
export const RELEASE_MANIFEST_SCHEMA_REQUIRED = [
  'schema_version',
  'manifest_id',
  'generation',
  'environment',
  'tenant_ids',
  'artifact_digest',
  'catalogue_digest',
  'requirements',
  'activate_operation_ids',
  'profile',
  'effective_from',
  'effective_to',
  'authority',
  'signatures',
] as const;

export const RELEASE_MANIFEST_JSON_SCHEMA: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:brightpath:release-control:release-manifest:v0-test',
  title: 'BrightPath release manifest (test identities only)',
  type: 'object',
  additionalProperties: false,
  required: RELEASE_MANIFEST_SCHEMA_REQUIRED,
  properties: {
    schema_version: { type: 'string', minLength: 1, maxLength: 64 },
    manifest_id: ID,
    generation: { type: 'integer', minimum: 0, maximum: 2147483647 },
    environment: {
      type: 'string',
      minLength: 1,
      maxLength: 64,
      pattern: '^[A-Za-z0-9._-]+$',
    },
    tenant_ids: {
      type: 'array',
      minItems: 1,
      maxItems: 1000,
      items: { type: 'string', minLength: 1, maxLength: 64 },
    },
    artifact_digest: DIGEST,
    catalogue_digest: DIGEST,
    config_digest: DIGEST,
    requirements: {
      type: 'array',
      maxItems: 5000,
      items: { $ref: '#/$defs/requirement' },
    },
    activate_operation_ids: {
      type: 'array',
      maxItems: 5000,
      items: OPERATION_ID,
    },
    profile: {
      type: 'object',
      additionalProperties: false,
      properties: {
        jurisdiction: BINDING_VALUE,
        institution: BINDING_VALUE,
        locale: BINDING_VALUE,
        device: BINDING_VALUE,
        identity: BINDING_VALUE,
        provider: BINDING_VALUE,
        journey_owner: BINDING_VALUE,
        data_owner: BINDING_VALUE,
      },
    },
    effective_from: DATE_TIME,
    effective_to: DATE_TIME,
    authority: {
      type: 'object',
      additionalProperties: false,
      required: ['authority_id', 'expires_at'],
      properties: { authority_id: ID, expires_at: DATE_TIME },
    },
    signatures: {
      type: 'array',
      maxItems: 16,
      items: { $ref: '#/$defs/signature' },
    },
    // Present only so the validator can refuse them as SELF_CHOSEN_* (FR-006).
    trusted_root: {},
    bootstrap_exceptions: {},
  },
  $defs: {
    requirement: {
      type: 'object',
      additionalProperties: false,
      required: ['requirement_id', 'operation_ids', 'dependencies', 'evidence'],
      properties: {
        requirement_id: ID,
        operation_ids: { type: 'array', maxItems: 500, items: OPERATION_ID },
        dependencies: { type: 'array', maxItems: 500, items: ID },
        evidence: {
          type: 'array',
          maxItems: 100,
          items: { $ref: '#/$defs/evidence' },
        },
      },
    },
    evidence: {
      type: 'object',
      additionalProperties: false,
      required: ['ref', 'observed_at', 'expires_at'],
      properties: {
        ref: { type: 'string', minLength: 1, maxLength: 300 },
        observed_at: DATE_TIME,
        expires_at: DATE_TIME,
      },
    },
    signature: {
      type: 'object',
      additionalProperties: false,
      required: ['key_id', 'signature'],
      properties: {
        key_id: ID,
        signature: { type: 'string', minLength: 1, maxLength: 4096 },
      },
    },
  },
};
