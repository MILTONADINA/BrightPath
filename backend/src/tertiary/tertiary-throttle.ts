/**
 * Provisional per-route throttle values from the feature-84 spec (API
 * Requirements) until LB-34 records a measurement: staff decision routes 30
 * per minute per principal, applicant submission and offer response 5 per
 * minute. Counters live in the shared PostgresThrottlerStorage; values may be
 * lowered freely and raised only by a recorded decision.
 */
export const TERTIARY_STAFF_THROTTLE = { long: { ttl: 60000, limit: 30 } };
export const TERTIARY_RESPONDER_THROTTLE = { long: { ttl: 60000, limit: 5 } };
export const TERTIARY_INQUIRY_THROTTLE = { long: { ttl: 60000, limit: 60 } };
