/**
 * BPB-SECURITY-PRINCIPAL-THREAT D3 - server wiring of the feature-82 policy.
 *
 * Spec: features/feature-82-security-principal-threat.md (FR-007, FR-010,
 * FR-011). Turns the pure verdicts of
 * common/graph-security-principal-threat-policy-helper.ts into typed
 * DomainExceptions and bounded, identifier-free operational signals. It adds no
 * route and enables no operation.
 */
import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  SUPPORT_ELEVATION_MAX_MINUTES,
  supportElevationValid,
} from '../common/graph-security-principal-threat-policy-helper';

/** Env var that may LOWER (never raise) the 60-minute support ceiling. */
export const SUPPORT_ELEVATION_MAX_MINUTES_ENV = 'SUPPORT_ELEVATION_MAX_MINUTES';

/**
 * FR-011 configurable maximum. O-05-2 fixes the ceiling at 60 minutes, so a
 * configured value can only shorten it; an absent or invalid value falls back
 * to the ceiling (the decided default), never to "no expiry".
 */
export function supportElevationMaxMinutes(
  env: Readonly<Record<string, string | undefined>> = process.env,
): number {
  const raw = env[SUPPORT_ELEVATION_MAX_MINUTES_ENV];
  const parsed = raw === undefined ? NaN : Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return SUPPORT_ELEVATION_MAX_MINUTES;
  }
  return Math.min(parsed, SUPPORT_ELEVATION_MAX_MINUTES);
}

/** Mandatory expiry for a new support elevation (server clock only). */
export function computeSupportElevationExpiry(
  now: Date,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Date {
  return new Date(now.getTime() + supportElevationMaxMinutes(env) * 60_000);
}

export interface SupportElevationRow {
  started_at?: Date | string | null;
  expires_at: Date | string | null;
}

export function supportElevationExpiredException(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_SUPPORT_ELEVATION_EXPIRED,
    'Support elevation has expired',
  );
}

/**
 * FR-011: throw the distinct SUPPORT_ELEVATION_EXPIRED code for an expired or
 * expiry-less elevation. A null `expires_at` is NOT non-expiring: it fails
 * closed. When `started_at` is known the 60-minute ceiling is also enforced.
 */
export function assertSupportElevationNotExpired(
  row: SupportElevationRow,
  now: Date,
): void {
  if (!row.expires_at) throw supportElevationExpiredException();
  const expiresAt = new Date(row.expires_at);
  if (Number.isNaN(expiresAt.getTime())) throw supportElevationExpiredException();
  if (row.started_at) {
    const verdict = supportElevationValid(
      {
        operatorId: 'support',
        reason: 'recorded',
        startedAt: new Date(row.started_at),
        expiresAt,
      },
      now,
    );
    if (!verdict.valid) throw supportElevationExpiredException();
    return;
  }
  if (expiresAt.getTime() <= now.getTime()) {
    throw supportElevationExpiredException();
  }
}

/**
 * FR-011 start alert. Bounded event name, no tenant/user labels in the signal
 * name; the opaque session id lets the on-call owner find the audit row.
 */
export function emitSupportElevationStartedAlert(
  logger: Pick<Logger, 'warn'>,
  sessionId: string | undefined,
  expiresAt: Date,
): void {
  logger.warn(
    JSON.stringify({
      event: 'support_elevation.started',
      alert: true,
      session: sessionId ?? null,
      expires_at: expiresAt.toISOString(),
    }),
  );
}

/** FR-007: the typed step-up denial (403, machine-readable REAUTH_REQUIRED). */
export function reauthRequiredException(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_REAUTH_REQUIRED,
    'Recent re-authentication required',
    { stepUp: 'REAUTH_REQUIRED' },
  );
}
