/**
 * Provisional per-route throttle values from feature 14 (API Requirements)
 * until LB-34 records a measurement: provisioning 5/min, archive/restore
 * 5/min, withdraw 60/min, config write 30/min. Counters live in the shared
 * PostgresThrottlerStorage; values may be lowered freely and raised only by a
 * recorded decision.
 */
export const PROVISION_THROTTLE = { long: { ttl: 60000, limit: 5 } };
export const LIFECYCLE_THROTTLE = { long: { ttl: 60000, limit: 5 } };
export const WITHDRAW_THROTTLE = { long: { ttl: 60000, limit: 60 } };
export const CONFIG_WRITE_THROTTLE = { long: { ttl: 60000, limit: 30 } };
