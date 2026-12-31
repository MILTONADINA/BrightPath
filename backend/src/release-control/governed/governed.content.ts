/**
 * Feature 55: a stored record's JSON content is read back through a field check,
 * never assumed. A version whose content does not have its family's shape fails
 * the read, so no reader acts on a half-record.
 */
export type ContentCheck = (value: unknown) => boolean;

export const isText: ContentCheck = (value) => typeof value === 'string';
export const isCount: ContentCheck = (value) => Number.isFinite(value);
export const isFlag: ContentCheck = (value) => typeof value === 'boolean';
export const isTextList: ContentCheck = (value) =>
  Array.isArray(value) && value.every(isText);
export const nullable =
  (check: ContentCheck): ContentCheck =>
  (value) =>
    value === null || check(value);
export const oneOf =
  (...allowed: string[]): ContentCheck =>
  (value) =>
    allowed.some((entry) => entry === value);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A guard for `T`: every field of `T` must be named with its check. */
export function contentGuard<T>(shape: { [K in keyof T]-?: ContentCheck }) {
  const checks: [string, ContentCheck][] = Object.entries(shape);
  return (value: unknown): value is T =>
    isRecord(value) && checks.every(([key, check]) => check(value[key]));
}

export function storedContent<T>(
  content: unknown,
  is: (value: unknown) => value is T,
): T {
  if (!is(content))
    throw new Error('GOVERNED_CONTENT_INVALID: unreadable record content');
  return content;
}
