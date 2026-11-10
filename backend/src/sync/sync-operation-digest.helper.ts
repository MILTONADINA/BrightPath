import { createHash } from 'node:crypto';

/**
 * Deterministic JSON: object keys sorted, undefined members dropped. The client
 * and server must canonicalise identically for the semantic digest to match.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const members = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${members.join(',')}}`;
}

/** sha256 (hex) over the canonical {operation_id, record_id, payload} tuple. */
export function semanticDigest(
  operationId: string,
  recordId: string,
  payload: Record<string, unknown>,
): string {
  return createHash('sha256')
    .update(
      canonicalJson({
        operation_id: operationId,
        record_id: recordId,
        payload,
      }),
    )
    .digest('hex');
}
