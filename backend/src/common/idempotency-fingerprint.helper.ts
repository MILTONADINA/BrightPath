import { createHash, createHmac } from 'crypto';

/**
 * Produce a stable digest for effect-defining idempotency inputs.
 *
 * Object property order is transport noise, while array order and scalar types
 * are semantic. The explicit namespace lets unrelated durable claims reuse the
 * canonical encoder without ever sharing an identity domain.
 */
export function idempotencyFingerprint(
  namespace: string,
  value: unknown,
): string {
  return createHash('sha256')
    .update(namespace)
    .update('\u0000')
    .update(stableSerialize(value, new Set<object>()))
    .digest('hex');
}

/**
 * Same canonical encoding, keyed by a server-held secret. Used for bodies that
 * carry passwords, invitation tokens or TOTP codes: an unkeyed digest of such a
 * body is brute-forceable by anyone who can read the stored row.
 */
export function keyedIdempotencyFingerprint(
  namespace: string,
  value: unknown,
  secret: string,
): string {
  return createHmac('sha256', secret)
    .update(namespace)
    .update('\u0000')
    .update(stableSerialize(value, new Set<object>()))
    .digest('hex');
}

function stableSerialize(value: unknown, ancestors: Set<object>): string {
  if (value === null) return 'null';
  if (value === undefined) return '{"$undefined":true}';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return '{"$number":"NaN"}';
    if (value === Infinity) return '{"$number":"Infinity"}';
    if (value === -Infinity) return '{"$number":"-Infinity"}';
    if (Object.is(value, -0)) return '{"$number":"-0"}';
    return String(value);
  }
  if (typeof value === 'bigint') {
    return `{"$bigint":${JSON.stringify(value.toString())}}`;
  }
  if (typeof value === 'symbol' || typeof value === 'function') {
    return `{"$unsupported":${JSON.stringify(typeof value)}}`;
  }

  const object = value;
  if (ancestors.has(object)) {
    throw new TypeError('Circular idempotency input cannot be fingerprinted');
  }
  ancestors.add(object);
  try {
    if (value instanceof Date) {
      return `{"$date":${JSON.stringify(value.toISOString())}}`;
    }
    if (Buffer.isBuffer(value)) {
      return `{"$bytes":${JSON.stringify(value.toString('base64'))}}`;
    }
    if (Array.isArray(value)) {
      return `[${value
        .map((entry) => stableSerialize(entry, ancestors))
        .join(',')}]`;
    }

    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${stableSerialize(record[key], ancestors)}`,
      )
      .join(',')}}`;
  } finally {
    ancestors.delete(object);
  }
}
