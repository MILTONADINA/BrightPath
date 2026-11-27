import type { JsonSchema } from './json-schema-subset';

/**
 * Feature 39 FR-004 / FR-015: machine schema of the redacted release-control
 * receipt (the AC-007 projection `projectReceipt` returns for admission,
 * activation, rollback and emergency disable). It is closed: a receipt that
 * carried any field outside this set (manifest body, signature, actor
 * identity, request digest) fails the schema.
 */
export const ADMISSION_RECEIPT_ACTIONS = [
  'ADMIT',
  'ACTIVATE',
  'ROLLBACK',
  'EMERGENCY_DISABLE',
] as const;
export const ADMISSION_RECEIPT_RESULTS = [
  'ADMITTED',
  'REFUSED',
  'ACTIVATED',
  'DENIED',
  'DISABLED',
] as const;

export const ADMISSION_RECEIPT_JSON_SCHEMA: JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:brightpath:release-control:admission-receipt:v0-test',
  title: 'BrightPath release-control receipt (redacted projection)',
  type: 'object',
  additionalProperties: false,
  required: [
    'receipt_id',
    'intent_id',
    'action',
    'result',
    'reasons',
    'created_at',
  ],
  properties: {
    receipt_id: { type: 'string', format: 'uuid' },
    intent_id: { type: 'string', format: 'uuid' },
    action: { type: 'string', enum: ADMISSION_RECEIPT_ACTIONS },
    result: { type: 'string', enum: ADMISSION_RECEIPT_RESULTS },
    reasons: {
      type: 'array',
      maxItems: 64,
      uniqueItems: true,
      items: {
        type: 'string',
        minLength: 1,
        maxLength: 80,
        pattern: '^[A-Z0-9_]+$',
      },
    },
    manifest_id: { type: ['string', 'null'], maxLength: 120 },
    generation: { type: ['integer', 'null'], minimum: 0 },
    created_at: { type: 'string', format: 'date-time' },
  },
};
