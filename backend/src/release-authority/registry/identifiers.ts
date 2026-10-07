import { createHash, randomUUID } from 'node:crypto';
import type { OperationCatalogue } from '../operation-catalogue';
import type { OperationContract } from './operation-contracts';

/**
 * INV-CONTRACT-029 — the five disjoint identifier namespaces of ADR-007 §1 and
 * BP-IDENTIFIER-CONTRACT-001. Branded types make substitution a compile error;
 * the validators make it a runtime refusal at a client boundary.
 *
 * - `catalogue_operation_id`: one immutable operation type (never client-chosen
 *   authority; derived from the invoked handler).
 * - `intent_id`: one logical mutation across retries (client UUID).
 * - `request_id`: one transport or worker attempt (opaque).
 * - `idempotency_key`: an opaque replay key, bound server-side to the
 *   operation, intent, actor, scope and semantic request digest.
 * - `effect_id`: one durable server effect; only the server issues it.
 */
declare const namespace: unique symbol;
type Branded<Namespace extends string> = string & {
  readonly [namespace]: Namespace;
};
export type CatalogueOperationId = Branded<'catalogue_operation_id'>;
export type IntentId = Branded<'intent_id'>;
export type RequestId = Branded<'request_id'>;
export type IdempotencyKey = Branded<'idempotency_key'>;
export type EffectId = Branded<'effect_id'>;

const CATALOGUE_SHAPE = /^(?:http|edge|cron|queue|startup)\.[\w.$-]+$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REQUEST = /^[A-Za-z0-9._:-]{8,128}$/;
const KEY = /^[\x21-\x7e]{8,255}$/;

function foreignCatalogueShape(value: string): boolean {
  return CATALOGUE_SHAPE.test(value);
}

export function parseCatalogueOperationId(
  value: unknown,
  catalogue: OperationCatalogue,
): CatalogueOperationId | null {
  return typeof value === 'string' && catalogue.entries.has(value)
    ? (value as CatalogueOperationId)
    : null;
}

export function parseIntentId(value: unknown): IntentId | null {
  return typeof value === 'string' && UUID.test(value)
    ? (value as IntentId)
    : null;
}

export function parseRequestId(value: unknown): RequestId | null {
  return typeof value === 'string' &&
    REQUEST.test(value) &&
    !foreignCatalogueShape(value)
    ? (value as RequestId)
    : null;
}

export function parseIdempotencyKey(value: unknown): IdempotencyKey | null {
  return typeof value === 'string' &&
    KEY.test(value) &&
    !foreignCatalogueShape(value)
    ? (value as IdempotencyKey)
    : null;
}

/** Only the server mints effect identities; there is no client parser. */
export function issueEffectId(): EffectId {
  return randomUUID() as EffectId;
}

export interface ClientIdentifierBinding {
  readonly catalogueOperationId: string;
  readonly requestId: string;
  readonly intentId?: string | null;
  readonly idempotencyKey?: string | null;
  readonly effectId?: string | null;
}

export type IdentifierFinding =
  | 'CATALOGUE_OPERATION_UNKNOWN'
  | 'OPERATION_CONTRACT_UNDECLARED'
  | 'REQUEST_ID_MALFORMED'
  | 'INTENT_ID_MALFORMED'
  | 'IDEMPOTENCY_KEY_MALFORMED'
  | 'CLIENT_SUPPLIED_EFFECT_ID'
  | 'NAMESPACE_COLLISION'
  | 'CATALOGUE_ID_IN_FOREIGN_SLOT'
  | 'INTENT_REQUIRED'
  | 'INTENT_FORBIDDEN'
  | 'IDEMPOTENCY_KEY_REQUIRED'
  | 'IDEMPOTENCY_KEY_FORBIDDEN';

/** Validate identifiers a client presents for one catalogued operation. */
export function validateClientIdentifierBinding(
  binding: ClientIdentifierBinding,
  contract: OperationContract | undefined,
  catalogue: OperationCatalogue,
): IdentifierFinding[] {
  const findings = new Set<IdentifierFinding>();
  if (!parseCatalogueOperationId(binding.catalogueOperationId, catalogue)) {
    findings.add('CATALOGUE_OPERATION_UNKNOWN');
  }
  if (!contract) findings.add('OPERATION_CONTRACT_UNDECLARED');
  if (binding.effectId != null) findings.add('CLIENT_SUPPLIED_EFFECT_ID');

  const presented = [
    binding.requestId,
    binding.intentId,
    binding.idempotencyKey,
  ].filter((value): value is string => typeof value === 'string');
  if (new Set(presented).size !== presented.length) {
    findings.add('NAMESPACE_COLLISION');
  }
  if (presented.some(foreignCatalogueShape)) {
    findings.add('CATALOGUE_ID_IN_FOREIGN_SLOT');
  }
  if (!parseRequestId(binding.requestId)) findings.add('REQUEST_ID_MALFORMED');

  const hasIntent = binding.intentId != null;
  const hasKey = binding.idempotencyKey != null;
  if (hasIntent && !parseIntentId(binding.intentId)) {
    findings.add('INTENT_ID_MALFORMED');
  }
  if (hasKey && !parseIdempotencyKey(binding.idempotencyKey)) {
    findings.add('IDEMPOTENCY_KEY_MALFORMED');
  }
  if (contract) {
    const intentRequired = contract.intentId === 'REQUIRED';
    const keyRequired = contract.idempotencyKey === 'REQUIRED';
    if (intentRequired && !hasIntent) findings.add('INTENT_REQUIRED');
    if (!intentRequired && hasIntent) findings.add('INTENT_FORBIDDEN');
    if (keyRequired && !hasKey) findings.add('IDEMPOTENCY_KEY_REQUIRED');
    if (!keyRequired && hasKey) findings.add('IDEMPOTENCY_KEY_FORBIDDEN');
  }
  return [...findings];
}

export interface IdempotencyBinding {
  readonly catalogueOperationId: string;
  readonly intentId: string;
  readonly principalId: string;
  readonly tenantId: string;
  readonly resourceScope: string;
  readonly semanticDigest: string;
}

/**
 * ADR-007 §1: a replay key is valid only for the same operation type, intent,
 * actor, tenant/resource scope and canonical semantic request. Length-prefixed
 * fields make the digest injective, so no field can borrow another's bytes.
 */
export function idempotencyBindingDigest(binding: IdempotencyBinding): string {
  const hash = createHash('sha256');
  for (const value of [
    binding.catalogueOperationId,
    binding.intentId,
    binding.principalId,
    binding.tenantId,
    binding.resourceScope,
    binding.semanticDigest,
  ]) {
    const bytes = Buffer.from(value, 'utf8');
    hash.update(`${bytes.length}:`);
    hash.update(bytes);
  }
  return `sha256:${hash.digest('hex')}`;
}
