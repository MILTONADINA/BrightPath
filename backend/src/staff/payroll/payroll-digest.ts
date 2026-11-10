import { createHash } from 'node:crypto';

/**
 * Content addressing for payroll snapshots, calculations and exports.
 * Canonical JSON refuses JavaScript numbers: money must already be a decimal
 * string, so no binary floating point can take part in a digest (FR-011).
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    throw new TypeError('payroll canonical JSON refuses JavaScript numbers');
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(',')}}`;
  }
  throw new TypeError('payroll canonical JSON received an unsupported value');
}

export function payrollDigest(value: unknown): string {
  return `sha256:${createHash('sha256')
    .update(canonicalJson(value), 'utf8')
    .digest('hex')}`;
}
