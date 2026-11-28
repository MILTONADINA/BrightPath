import type { Prisma } from '@prisma/client';

/**
 * Converts a validated value into a Prisma JSON input without a type
 * assertion: every branch is narrowed by a runtime check, and anything that is
 * not JSON (undefined, function, symbol, bigint) is dropped or nulled.
 */
export function toJsonValue(value: unknown): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (Array.isArray(value)) return value.map(toJsonValue);
  if (typeof value === 'object') return toJsonObject(value);
  return null;
}

/** Object form of toJsonValue, for a required JSON object column. */
export function toJsonObject(value: object): Prisma.InputJsonObject {
  const out: Record<string, Prisma.InputJsonValue | null> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (inner !== undefined) out[key] = toJsonValue(inner);
  }
  return out;
}
