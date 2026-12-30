/**
 * Review LOW (pre-gate budget, INV-AUTHZ-043): bounds for the per-IP budget
 * that runs before ReleaseAdmissionGuard, read from the same configuration
 * source as the global throttlers (process environment, cf. THROTTLE_SHORT /
 * THROTTLE_MEDIUM / THROTTLE_LONG in app.module.ts).
 *
 *   RELEASE_PREGATE_LIMIT   requests per window per client IP
 *                           integer in [1, 100000]; default 120
 *   RELEASE_PREGATE_TTL_MS  window length in milliseconds
 *                           integer in [1000, 3600000]; default 60000
 *
 * The defaults equal the existing 'long' throttler (120 per 60 s). A missing
 * or out-of-range value falls back to the documented default and is reported
 * as invalid, never widened to "unlimited".
 */
export const RELEASE_PREGATE_DEFAULTS = Object.freeze({
  limit: 120,
  ttl_ms: 60_000,
});
export const RELEASE_PREGATE_RANGES = Object.freeze({
  limit: { min: 1, max: 100_000 },
  ttl_ms: { min: 1_000, max: 3_600_000 },
});

export interface ReleasePreGateBudget {
  limit: number;
  ttl_ms: number;
  invalid: string[];
}

function bounded(
  raw: string | undefined,
  range: { min: number; max: number },
  fallback: number,
): number | null {
  if (raw === undefined || raw.trim() === '') return fallback;
  if (!/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= range.min && n <= range.max ? n : null;
}

export function releasePreGateBudget(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ReleasePreGateBudget {
  const invalid: string[] = [];
  const limit = bounded(
    env.RELEASE_PREGATE_LIMIT,
    RELEASE_PREGATE_RANGES.limit,
    RELEASE_PREGATE_DEFAULTS.limit,
  );
  const ttl = bounded(
    env.RELEASE_PREGATE_TTL_MS,
    RELEASE_PREGATE_RANGES.ttl_ms,
    RELEASE_PREGATE_DEFAULTS.ttl_ms,
  );
  if (limit === null) invalid.push('RELEASE_PREGATE_LIMIT');
  if (ttl === null) invalid.push('RELEASE_PREGATE_TTL_MS');
  return {
    limit: limit ?? RELEASE_PREGATE_DEFAULTS.limit,
    ttl_ms: ttl ?? RELEASE_PREGATE_DEFAULTS.ttl_ms,
    invalid,
  };
}
