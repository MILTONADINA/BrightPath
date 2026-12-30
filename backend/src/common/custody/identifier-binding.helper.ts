/**
 * Feature 26 FR-016 / FR-018 (BP-IDENTIFIER-CONTRACT-001).
 *
 * One identifier taxonomy, no aliases:
 *  - catalogue_operation_id: the immutable allowlisted operation type;
 *  - intent_id: one logical mutation;
 *  - request_id: one transport attempt;
 *  - idempotency_key: bound to type + intent + principal + scope + digest;
 *  - effect_id: assigned by the server only.
 * Every malformed binding fails closed.
 */

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BindingFailure =
  | 'MISSING_CATALOGUE_OPERATION_ID'
  | 'MALFORMED_CATALOGUE_OPERATION_ID'
  | 'MISSING_REQUEST_ID'
  | 'MALFORMED_REQUEST_ID'
  | 'MISSING_INTENT_ID'
  | 'MALFORMED_INTENT_ID'
  | 'MISSING_IDEMPOTENCY_KEY'
  | 'MALFORMED_IDEMPOTENCY_KEY'
  | 'READ_CARRIES_MUTATION_IDENTIFIER'
  | 'CLIENT_SUPPLIED_EFFECT_ID';

export type BindingVerdict =
  { ok: true } | { ok: false; failure: BindingFailure };

export interface RequestIdentifiers {
  catalogue_operation_id?: unknown;
  request_id?: unknown;
  intent_id?: unknown;
  idempotency_key?: unknown;
  effect_id?: unknown;
}

const fail = (failure: BindingFailure): BindingVerdict => ({
  ok: false,
  failure,
});

function checkId(
  value: unknown,
  pattern: RegExp,
  missing: BindingFailure,
  malformed: BindingFailure,
): BindingFailure | null {
  if (value === undefined || value === null || value === '') return missing;
  if (typeof value !== 'string' || !pattern.test(value)) return malformed;
  return null;
}

/** FR-018: a read carries type + request id and invents nothing else. */
export function validateReadBinding(ids: RequestIdentifiers): BindingVerdict {
  const base =
    checkId(
      ids.catalogue_operation_id,
      ID_PATTERN,
      'MISSING_CATALOGUE_OPERATION_ID',
      'MALFORMED_CATALOGUE_OPERATION_ID',
    ) ??
    checkId(
      ids.request_id,
      UUID_PATTERN,
      'MISSING_REQUEST_ID',
      'MALFORMED_REQUEST_ID',
    );
  if (base) return fail(base);
  if (
    ids.intent_id !== undefined ||
    ids.idempotency_key !== undefined ||
    ids.effect_id !== undefined
  ) {
    return fail('READ_CARRIES_MUTATION_IDENTIFIER');
  }
  return { ok: true };
}

/** FR-016: a mutation carries all four client ids and never an effect id. */
export function validateMutationBinding(
  ids: RequestIdentifiers,
): BindingVerdict {
  if (ids.effect_id !== undefined) return fail('CLIENT_SUPPLIED_EFFECT_ID');
  const failure =
    checkId(
      ids.catalogue_operation_id,
      ID_PATTERN,
      'MISSING_CATALOGUE_OPERATION_ID',
      'MALFORMED_CATALOGUE_OPERATION_ID',
    ) ??
    checkId(
      ids.intent_id,
      UUID_PATTERN,
      'MISSING_INTENT_ID',
      'MALFORMED_INTENT_ID',
    ) ??
    checkId(
      ids.request_id,
      UUID_PATTERN,
      'MISSING_REQUEST_ID',
      'MALFORMED_REQUEST_ID',
    ) ??
    checkId(
      ids.idempotency_key,
      ID_PATTERN,
      'MISSING_IDEMPOTENCY_KEY',
      'MALFORMED_IDEMPOTENCY_KEY',
    );
  return failure ? fail(failure) : { ok: true };
}

/** What an idempotency key is bound to (FR-016). request_id is excluded. */
export interface IdempotencyBinding {
  catalogueOperationId: string;
  intentId: string;
  principalId: string;
  tenantId: string;
  /** Applicable school/resource scope, '' when the operation has none. */
  resourceScope: string;
  semanticDigest: string;
}

export type ReuseVerdict =
  | { outcome: 'NEW' }
  | { outcome: 'REPLAY' }
  | {
      outcome: 'CONFLICT';
      field: keyof IdempotencyBinding;
    };

const BINDING_FIELDS: (keyof IdempotencyBinding)[] = [
  'catalogueOperationId',
  'intentId',
  'principalId',
  'tenantId',
  'resourceScope',
  'semanticDigest',
];

/**
 * Compare a presented binding with the stored one for the same key. A retry
 * with a new request_id is a REPLAY; any changed bound field CONFLICTs, also
 * after a lost response (the stored binding persists independently of it).
 */
export function compareIdempotencyBinding(
  stored: IdempotencyBinding | null,
  presented: IdempotencyBinding,
): ReuseVerdict {
  if (!stored) return { outcome: 'NEW' };
  for (const field of BINDING_FIELDS) {
    if (stored[field] !== presented[field])
      return { outcome: 'CONFLICT', field };
  }
  return { outcome: 'REPLAY' };
}
