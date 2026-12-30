/**
 * Explicit text conversions for values typed `unknown` (JSON columns, error
 * metadata, query input). `String(value)` on an arbitrary object yields
 * '[object Object]', which silently stands in for data; these helpers say
 * what each kind of value becomes instead.
 */

/**
 * The text of a value expected to be a scalar: a string as-is; a number,
 * boolean or bigint exactly as String() renders it. Anything else (null,
 * undefined, object, array, symbol, function) has no scalar text and gives
 * `fallback`.
 */
export function scalarText(value: unknown, fallback = ''): string {
  switch (typeof value) {
    case 'string':
      return value;
    case 'number':
    case 'boolean':
    case 'bigint':
      return String(value);
    default:
      return fallback;
  }
}

/**
 * Display text of any value (export cells): String() semantics for scalars,
 * arrays (elements joined by ','), Dates and objects that define their own
 * toString (Decimal); a plain object is rendered as JSON, never as
 * '[object Object]'. null and undefined give ''.
 */
export function displayText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') return value.toString();
  if (typeof value !== 'object') return scalarText(value);
  if (Array.isArray(value)) return value.map(displayText).join(',');
  const own = (value as { toString?: unknown }).toString;
  if (typeof own === 'function' && own !== Object.prototype.toString) {
    return (value as { toString(): string }).toString();
  }
  return JSON.stringify(value);
}
