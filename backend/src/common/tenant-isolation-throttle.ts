/**
 * Feature 37 FR-001 / FR-011 (spec API Requirements): audit search and report
 * reads run on a dedicated per-principal bucket.
 *
 * PROVISIONAL VALUES pending LB-34 calibration. They equal the shared
 * PostgresThrottlerStorage tiers (SECURITY_SPEC 1.2; backend/src/app.module.ts):
 * short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s. Applied as a
 * per-route `@Throttle` override so LB-34 can retune these reads without
 * touching any other route. The values are fixed here on purpose: the global
 * tiers read THROTTLE_* environment overrides, this bucket does not.
 *
 * Why this is a dedicated bucket: @nestjs/throttler 6 keys every counter by
 * (controller class, handler name, throttler name, tracker), so each
 * decorated handler keeps its own counters, separate from every other route.
 * The tracker is the principal: AppThrottlerGuard.getTracker returns the
 * verified JWT `sub` when a valid bearer is present and falls back to
 * `req.ip` only for an absent/invalid bearer (these routes then reject the
 * request at SupabaseGuard). Counters live in the shared Postgres store, so
 * they hold across serverless instances. The global guard is NOT changed here.
 *
 * Open questions (recorded in workers/open-questions/s37.md):
 * - The spec says a 429 carries `Retry-After`. The stock ThrottlerGuard names
 *   the header per tier (`Retry-After-short`, `Retry-After-medium`,
 *   `Retry-After-long`); only a tier named `default` emits plain
 *   `Retry-After`. Emitting the plain header is a global-guard change.
 * - Fail-closed on a counter-store error is a property of
 *   PostgresThrottlerStorage, not of this override, and is not re-proved here.
 */
export interface TenantIsolationThrottleTier {
  readonly limit: number;
  readonly ttl: number;
}

export const TENANT_ISOLATION_READ_THROTTLE: Readonly<
  Record<'short' | 'medium' | 'long', TenantIsolationThrottleTier>
> = Object.freeze({
  short: Object.freeze({ limit: 5, ttl: 1000 }),
  medium: Object.freeze({ limit: 30, ttl: 10000 }),
  long: Object.freeze({ limit: 120, ttl: 60000 }),
});

/** Handlers that carry the override (the row test proves each one). */
export const TENANT_ISOLATION_THROTTLED_HANDLERS = Object.freeze([
  'AuditSearchSnapshotController.search',
  'AuditSearchSnapshotController.createSnapshot',
  'ReportProjectionController.view',
] as const);
