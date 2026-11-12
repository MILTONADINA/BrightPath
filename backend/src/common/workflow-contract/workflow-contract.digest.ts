import { createHash } from 'crypto';

/** Canonical JSON: object keys sorted, no insignificant whitespace. */
export function workflowCanonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => workflowCanonicalJson(item)).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map(
        (key) => `${JSON.stringify(key)}:${workflowCanonicalJson(record[key])}`,
      )
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function workflowContentDigest(value: unknown): string {
  return `sha256:${createHash('sha256').update(workflowCanonicalJson(value)).digest('hex')}`;
}
