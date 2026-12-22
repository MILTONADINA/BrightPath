/**
 * A request body or argument exactly as it can arrive at runtime (JSON `null`,
 * omitted required fields) when the declared DTO type does not describe it.
 * Typed replacement for an any-cast on deliberately malformed test inputs: the
 * target type is inferred from the call site, so the rest of the call stays
 * type-checked.
 */
export function wireInput<T>(value: unknown): T {
  return value as T;
}
