/** SEC-028 / BP-ERROR-CONTRACT-001 FR-003: narrow typed-detail projections. */
import { ErrorCode } from './error-codes';

/** Only value-free issue metadata authored by the validation pipe survives. */
export function redactValidationIssues(
  value: unknown,
  redact: (text: string) => string,
): unknown[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.slice(0, 50).flatMap<unknown>((item: unknown) => {
    if (typeof item === 'string') return [redact(item)];
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const row = item as Record<string, unknown>;
    if (
      typeof row.path !== 'string' ||
      typeof row.code !== 'string' ||
      typeof row.constraint !== 'string'
    )
      return [];
    const out: Record<string, string> = {};
    for (const key of ['path', 'code', 'constraint', 'message']) {
      if (typeof row[key] === 'string') out[key] = redact(row[key]);
    }
    return [out];
  });
}

/** Do not generalize this to arbitrary nested objects or caller-scoped data. */
export function redactClientSupportDetails(
  code: string,
  value: unknown,
  redact: (text: string) => string,
): Record<string, unknown> | undefined {
  if (
    code !== String(ErrorCode.CLIENT_VERSION_UNSUPPORTED) ||
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  )
    return undefined;
  const row = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (
    row.minimum_supported_build === null ||
    (typeof row.minimum_supported_build === 'number' &&
      Number.isSafeInteger(row.minimum_supported_build))
  )
    out.minimum_supported_build = row.minimum_supported_build;
  if (row.update_target === null || typeof row.update_target === 'string')
    out.update_target =
      typeof row.update_target === 'string' ? redact(row.update_target) : null;
  return Object.keys(out).length ? out : undefined;
}
