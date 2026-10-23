const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A UUID or a thrown error: an empty or malformed id must never reach a SQL literal. */
export function requireUuid(label: string, value: string | null | undefined): string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new Error(`${label} is not a UUID (got ${value === '' ? 'an empty string' : typeof value}).`);
  }
  return value;
}

/** `null` is the only way to write a tenant-wide row; an empty string throws. */
export function uuidOrNull(label: string, value: string | null): string {
  return value === null ? 'null' : `'${requireUuid(label, value)}'`;
}

export const q = (v: string): string => `'${v.replace(/'/g, "''")}'`;
