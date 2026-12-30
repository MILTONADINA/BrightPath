import { Throttle } from '@nestjs/throttler';

/**
 * BPA-OFFLINE-RECOVERY FR-003 provisional rate limits
 * (features/feature-28-offline-recovery.md, API Requirements, rate-limit
 * paragraph; SECURITY_SPEC 1.2; LB-34 calibration pending).
 *
 * Per-route overrides of the shared `long` tier held in the cross-instance
 * PostgresThrottlerStorage (fail closed, 429 with Retry-After, no scope hint).
 * The gate sits on the same handler as OfflineRecoveryOperationGate, so a
 * denied cross-profile attempt consumes the same budget as an admitted one and
 * the limiter cannot be used as an admission oracle. Replay routes
 * (POST /sync/:table, POST /sync/record/:table) keep their existing limits.
 */
export const OFFLINE_RECOVERY_READ_THROTTLE = {
  long: { limit: 30, ttl: 60_000 },
} as const;

/** Export-class abuse model: pack creation and POST /sync/offline-pack. */
export const OFFLINE_RECOVERY_EXPORT_THROTTLE = {
  long: { limit: 10, ttl: 60_000 },
} as const;

/** Pack manifest/download, preload and conflict reads: 30 per minute. */
export function OfflineRecoveryReadThrottle(): MethodDecorator &
  ClassDecorator {
  return Throttle({ long: { ...OFFLINE_RECOVERY_READ_THROTTLE.long } });
}

/** Pack creation and sync offline-pack export: 10 per minute. */
export function OfflineRecoveryExportThrottle(): MethodDecorator &
  ClassDecorator {
  return Throttle({ long: { ...OFFLINE_RECOVERY_EXPORT_THROTTLE.long } });
}
