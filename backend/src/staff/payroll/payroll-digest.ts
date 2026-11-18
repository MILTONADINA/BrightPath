import { createHash } from 'node:crypto';

/**
 * Content addressing for payroll snapshots, calculations and exports.
 * Money must already be a decimal string; canonical JSON refuses any
 * non-integer JavaScript number, so no binary floating point can enter a
 * digest (FR-011). Safe integers are allowed only for counters such as versions.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new TypeError(
        'payroll canonical JSON refuses non-integer JavaScript numbers',
      );
    }
    return String(value);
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
  return sha256Text(canonicalJson(value));
}

/** Content address of exact bytes (exports, payslip documents). */
export function sha256Text(text: string): string {
  return `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`;
}
