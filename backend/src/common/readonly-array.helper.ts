/**
 * Array.isArray for a value declared as a readonly array (or not trusted to be
 * one). TypeScript narrows `Array.isArray(x)` on a `readonly T[]` to `any[]`,
 * which makes every later element read untyped; this guard keeps `T`.
 */
export function isReadonlyArray<T>(
  value: readonly T[] | null | undefined,
): value is readonly T[];
export function isReadonlyArray(value: unknown): value is readonly unknown[];
export function isReadonlyArray(value: unknown): boolean {
  return Array.isArray(value);
}
