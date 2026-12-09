/**
 * BPB-SECURITY-PRINCIPAL-THREAT D3 - server wiring of the feature-82 policy.
 *
 * Spec: features/feature-82-security-principal-threat.md (FR-007, FR-010,
 * FR-011). Turns the pure verdicts of
 * common/graph-security-principal-threat-policy-helper.ts into typed
 * DomainExceptions and bounded, identifier-free operational signals. It adds no
 * route and enables no operation.
 */
import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SUPPORT_ELEVATION_MAX_MINUTES } from '../common/graph-security-principal-threat-policy-helper';
import {
  supportElevationStartedEvent,
  type SupportElevationAlertDelivery,
  type SupportElevationAlertResult,
} from './support-elevation-alert.port';

/** Env var that may LOWER (never raise) the 60-minute support ceiling. */
export const SUPPORT_ELEVATION_MAX_MINUTES_ENV =
  'SUPPORT_ELEVATION_MAX_MINUTES';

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
 * closed. The 60-minute ceiling is enforced where the expiry is written
 * (computeSupportElevationExpiry); re-deriving it here
 * from a DB-clocked `started_at` would turn clock skew into false denials.
 */
export function assertSupportElevationNotExpired(
  row: SupportElevationRow,
  now: Date,
): void {
  const expiresAt = row.expires_at ? new Date(row.expires_at).getTime() : NaN;
  if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) {
    throw supportElevationExpiredException();
  }
}

/**
 * FR-011 / P05-N19-ALERT-001 start signal. Logging is only pending delivery.
 * A bound delivery seam requires a persisted matching receiver receipt; the
 * dormant service has no production binding. No target/reason/learner payload.
 */
export async function emitSupportElevationStartedAlert(
  logger: Pick<Logger, 'warn'>,
  sessionId: string | undefined,
  expiresAt: Date,
  delivery?: SupportElevationAlertDelivery,
): Promise<SupportElevationAlertResult> {
  const event = supportElevationStartedEvent(sessionId, expiresAt);
  logger.warn(
    JSON.stringify({
      event: 'support_elevation.started',
      alert: true,
      session: event?.session ?? null,
      expires_at: event?.expires_at ?? null,
    }),
  );
  if (!event) return { status: 'pending', eventId: null };
  if (delivery) return delivery.deliver(event);
  return { status: 'pending', eventId: `${event.event}:${event.session}` };
}

/** FR-007: the typed step-up denial (403, machine-readable REAUTH_REQUIRED). */
export function reauthRequiredException(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_REAUTH_REQUIRED,
    'Recent re-authentication required',
    { stepUp: 'REAUTH_REQUIRED' },
  );
}

// ------------------------------------------- FR-011 idempotent support mutations

/** Bounded Idempotency-Key value accepted on support-elevation mutations. */
export const SUPPORT_ELEVATION_IDEMPOTENCY_KEY_PATTERN =
  /^[A-Za-z0-9_.:-]{8,255}$/;

/** The single Idempotency-Key value on the request, or null. */
export function requestIdempotencyKey(
  req: Pick<Request, 'headers'>,
): string | null {
  const raw =
    req.headers?.['idempotency-key'] ?? req.headers?.['x-idempotency-key'];
  const value = Array.isArray(raw) ? (raw.length === 1 ? raw[0] : null) : raw;
  return typeof value === 'string' &&
    SUPPORT_ELEVATION_IDEMPOTENCY_KEY_PATTERN.test(value)
    ? value
    : null;
}

export function idempotencyKeyRequiredException(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_IDEMPOTENCY_KEY_REQUIRED,
    'A valid Idempotency-Key header is required for this operation',
    { header: 'Idempotency-Key' },
  );
}

/**
 * FR-011: start and end of a support elevation are sensitive mutations, so the
 * Idempotency-Key is MANDATORY (the global IdempotencyInterceptor only dedups
 * when a key is present). A missing or malformed key fails closed before any
 * effect; the interceptor then replays a duplicate and answers
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST for a changed body.
 */
@Injectable()
export class RequireIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (requestIdempotencyKey(req) === null) {
      throw idempotencyKeyRequiredException();
    }
    return true;
  }
}

/** Mandatory Idempotency-Key + its documented 2xx/400/409 contract. */
export function SupportElevationIdempotentMutation(created: string) {
  return applyDecorators(
    UseGuards(RequireIdempotencyKeyGuard),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Opaque client key (8-255 chars) binding one effect',
    }),
    ApiCreatedResponse({ description: created }),
    ApiBadRequestResponse({
      description: 'AUTH.IDEMPOTENCY_KEY.REQUIRED - key missing or malformed',
    }),
    ApiConflictResponse({
      description:
        'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST, or a request with this key is in progress',
    }),
  );
}
