/**
 * Validate the library return response boundary. The return never carries a
 * fine (BP-LIBRARY-RETURN-001); the disputed physical condition is a boolean.
 */
export function decodeLibraryReturn<T>(value: unknown): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid library return response');
  }
  const row = value as Record<string, unknown>;
  if (typeof row.conditionDisputed !== 'boolean') {
    throw new Error('Invalid library return condition flag');
  }
  return row as T;
}
