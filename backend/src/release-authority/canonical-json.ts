/**
 * Canonical JSON for signed release documents (ADR-007 §2/§4).
 *
 * Signatures cover exact bytes. The verifier additionally requires those
 * bytes to be the canonical encoding of their own parse: object keys sorted
 * by code unit, no insignificant whitespace, integers only. That single
 * comparison rejects duplicate keys (JSON.parse keeps the last one, so the
 * re-encoding differs), alternative spellings, invalid UTF-8 and a BOM, so
 * every verifier and signer agrees on one meaning per signed document.
 */
export class CanonicalJsonError extends Error {
  constructor(reason: string) {
    super(`Non-canonical JSON value: ${reason}`);
    this.name = 'CanonicalJsonError';
  }
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'boolean')
    return JSON.stringify(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new CanonicalJsonError('only safe integers are allowed');
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(',')}}`;
  }
  throw new CanonicalJsonError(`unsupported ${typeof value}`);
}

/** Parse bytes only if they are exactly the canonical encoding of the value. */
export function parseCanonicalJsonBytes(
  bytes: Buffer,
): { ok: true; value: unknown } | { ok: false } {
  const text = bytes.toString('utf8');
  let value: unknown;
  try {
    value = JSON.parse(text);
    return Buffer.from(canonicalJson(value), 'utf8').equals(bytes)
      ? { ok: true, value }
      : { ok: false };
  } catch {
    return { ok: false };
  }
}
