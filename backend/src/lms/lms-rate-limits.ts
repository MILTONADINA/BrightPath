/**
 * Feature 66 API Requirements: rate limits per principal on create and publish.
 * Per-route overrides of the shared PostgresThrottlerStorage `long` tier; the
 * AppThrottlerGuard tracker keys on the verified JWT subject. PROVISIONAL
 * values pending an owner-approved release-profile rate budget.
 */
export const LMS_MATERIAL_CREATE_THROTTLE = {
  long: { limit: 30, ttl: 60000 },
} as const;

export const LMS_MATERIAL_PUBLICATION_THROTTLE = {
  long: { limit: 10, ttl: 60000 },
} as const;

export const LMS_RATE_LIMITED_DESCRIPTION =
  'Too many requests from this principal (per-route rate limit)';
