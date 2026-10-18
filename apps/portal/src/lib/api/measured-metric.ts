/**
 * Shared "is this number a measurement?" gate (INV-TRUTH-002).
 *
 * Several backend endpoints return literal constants for metrics nothing
 * computes — e.g. `churn_rate: 0, growth_rate: 0` from
 * backend/src/platform/platform-stats.service.ts, and the whole metric half of
 * the owner school-comparison row. Rendered raw, those constants are read by
 * users as measured facts about their tenant.
 *
 * A metric counts as MEASURED when either:
 *   1. the payload lists its key in `measured_metrics` — the explicit signal a
 *      backend should send for each figure it actually computes; or
 *   2. the key is not on that endpoint's known-placeholder list AND the server
 *      sent a finite number.
 * Everything else becomes `null`, which every consumer must render as
 * "Not measured" rather than as a legitimate-looking zero.
 */

type RawRecord = Record<string, unknown>;

export function asRecord(raw: unknown): RawRecord {
  return raw && typeof raw === 'object' ? (raw as RawRecord) : {};
}

export function finiteOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function declaredMeasured(row: RawRecord): Set<string> {
  const declared = row.measured_metrics;
  return new Set(
    Array.isArray(declared)
      ? declared.filter((k): k is string => typeof k === 'string')
      : [],
  );
}

/**
 * Returns the metric only when the server actually measured it; `null` (=
 * "Not measured") for a placeholder the endpoint is known to fabricate.
 */
export function readMeasuredMetric(
  raw: unknown,
  key: string,
  placeholders: readonly string[],
): number | null {
  const row = asRecord(raw);
  if (!declaredMeasured(row).has(key) && placeholders.includes(key)) return null;
  return finiteOrNull(row[key]);
}

/** Normalized ISO-4217-ish code, or null when the server stated none. */
export function readCurrency(raw: unknown): string | null {
  const row = asRecord(raw);
  return typeof row.currency === 'string' && row.currency.trim().length > 0
    ? row.currency.trim().toUpperCase()
    : null;
}
