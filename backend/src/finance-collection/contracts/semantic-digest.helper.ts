import { createHash } from 'node:crypto';

/**
 * FR-003 (BP-GLOBAL-AC-004): the canonical, stable semantic digest of one
 * authorized request. Two requests that mean the same thing produce the same
 * digest whatever the key order or transport; any change to an authorized
 * field produces a different digest, so a reused `intent_id` with a changed
 * request is refused instead of replayed.
 *
 * Encoding rules (each one is load-bearing):
 * - The top-level field record and every nested object are encoded as an
 *   array of `[key, value]` pairs sorted by key (code-unit order), so key
 *   order never changes the digest.
 * - A top-level `undefined` field is encoded as `null` (an omitted optional
 *   and an explicit `null` are the same request); nested `undefined` object
 *   members are dropped.
 * - Nested arrays keep their order and are tagged (`{"$array": [...]}`), so an
 *   array can never collide with an encoded object.
 * - Strings are kept exactly (no trimming, case folding or Unicode
 *   normalisation): the digest binds the exact value the server will store.
 * - Numbers must be finite; `-0` is `0`. Exact money must travel as a decimal
 *   string, so a Decimal-like value is encoded by its `toString()`.
 * - Dates are encoded as their ISO instant; bigints as tagged strings.
 * - Functions, symbols, non-finite numbers and cyclic values are refused: the
 *   digest of an unknowable request is never computed.
 *
 * For a flat record of string or null fields this is byte-for-byte the
 * encoding `semanticDigest` in finance-collection-intent.helper.ts has always
 * used, so digests already stored by feature-19 services stay valid.
 */
export type CanonicalValue =
  | string
  | number
  | boolean
  | null
  | readonly CanonicalValue[]
  | { readonly [key: string]: CanonicalValue | undefined }
  | Date
  | bigint
  | DecimalLike;

export interface DecimalLike {
  toString(): string;
  toFixed(dp?: number): string;
  isFinite(): boolean;
}

/** Transport-only fields that never take part in the semantic digest. */
export const NON_SEMANTIC_REQUEST_FIELDS: readonly string[] = Object.freeze([
  'intent_id',
  'idempotency_key',
  'request_id',
]);

export class SemanticDigestInputError extends Error {
  constructor(reason: string) {
    super(`Semantic digest refused: ${reason}`);
    this.name = 'SemanticDigestInputError';
  }
}

function isDecimalLike(value: object): value is DecimalLike {
  const v = value as Partial<DecimalLike>;
  return (
    typeof v.toFixed === 'function' &&
    typeof v.isFinite === 'function' &&
    typeof v.toString === 'function'
  );
}

function encodeNested(value: unknown, seen: Set<object>): unknown {
  if (value === null) return null;
  switch (typeof value) {
    case 'string':
    case 'boolean':
      return value;
    case 'number':
      if (!Number.isFinite(value)) {
        throw new SemanticDigestInputError('non-finite number');
      }
      return Object.is(value, -0) ? 0 : value;
    case 'bigint':
      return { $bigint: value.toString() };
    case 'undefined':
      return null;
    case 'object':
      break;
    default:
      throw new SemanticDigestInputError(`unsupported ${typeof value}`);
  }
  const obj = value as object;
  if (seen.has(obj)) throw new SemanticDigestInputError('cyclic value');
  if (obj instanceof Date) {
    if (Number.isNaN(obj.getTime())) {
      throw new SemanticDigestInputError('invalid date');
    }
    return { $date: obj.toISOString() };
  }
  if (!Array.isArray(obj) && isDecimalLike(obj)) {
    if (!obj.isFinite())
      throw new SemanticDigestInputError('non-finite decimal');
    return obj.toString();
  }
  seen.add(obj);
  try {
    if (Array.isArray(obj)) {
      return { $array: obj.map((item) => encodeNested(item, seen)) };
    }
    return Object.keys(obj)
      .filter((key) => (obj as Record<string, unknown>)[key] !== undefined)
      .sort()
      .map((key) => [
        key,
        encodeNested((obj as Record<string, unknown>)[key], seen),
      ]);
  } finally {
    seen.delete(obj);
  }
}

/** Canonical pair-array encoding of one top-level field record. */
export function canonicalFields(
  fields: Readonly<Record<string, unknown>>,
): Array<[string, unknown]> {
  const seen = new Set<object>();
  return Object.keys(fields)
    .sort()
    .map((key) => [key, encodeNested(fields[key] ?? null, seen)]);
}

/** sha256 hex of `[operation, canonicalFields(fields)]`. */
export function canonicalSemanticDigest(
  operation: string,
  fields: Readonly<Record<string, unknown>>,
): string {
  if (typeof operation !== 'string' || operation.length === 0) {
    throw new SemanticDigestInputError('operation id is required');
  }
  return createHash('sha256')
    .update(JSON.stringify([operation, canonicalFields(fields)]))
    .digest('hex');
}

/**
 * Digest of one HTTP request as the contract binds it: the catalogue
 * operation, the server-derived scope (tenant, school, actor), the path
 * resource ids and every validated body field except the transport-only
 * ones. A client cannot move the request to another tenant, school or actor
 * under the same intent, because the scope is part of the digest and comes
 * from the verified principal, never the body.
 */
export function requestSemanticDigest(args: {
  catalogueOperationId: string;
  tenantId: string;
  organizationId: string | null;
  actorId: string | null;
  params?: Readonly<Record<string, string | undefined>>;
  body?: Readonly<Record<string, unknown>>;
}): string {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(args.body ?? {})) {
    if (!NON_SEMANTIC_REQUEST_FIELDS.includes(key)) body[key] = value;
  }
  return canonicalSemanticDigest(args.catalogueOperationId, {
    scope: {
      tenant_id: args.tenantId,
      organization_id: args.organizationId,
      actor_id: args.actorId,
    },
    params: args.params ?? {},
    body,
  });
}
