/**
 * Step-up and support-elevation signals (feature 82, FR-007 / FR-011 / US-82.3).
 *
 * The business transport (backend-api-client.ts, BFF transport group) calls
 * emitStepUpRequired when NestJS answers 403 with a typed step-up code. The app
 * shell's StepUpProvider subscribes and opens the "Confirm it is you" dialog.
 *
 * This module is deliberately a dumb in-memory bus:
 *  - it carries only the typed code and an opaque correlation id, never the
 *    request, its body, a resource name or any protected identifier;
 *  - it never replays a mutation. After a successful re-authentication the
 *    user retries the action themselves;
 *  - a local biometric/device unlock never emits or satisfies anything here.
 *    Only the server decides whether an elevation is fresh (US-82.3).
 */

export const STEP_UP_REQUIRED_CODES = Object.freeze([
  'AUTH.REAUTH.REQUIRED',
  'AUTH.MFA.REQUIRED',
] as const);

export type StepUpRequiredCode = (typeof STEP_UP_REQUIRED_CODES)[number];

export interface StepUpRequiredEvent {
  readonly code: StepUpRequiredCode;
  readonly correlationId?: string | null;
}

export type StepUpRequiredListener = (event: StepUpRequiredEvent) => void;

export const SUPPORT_ELEVATION_EXPIRED_CODE = 'AUTH.SUPPORT_ELEVATION.EXPIRED' as const;

/**
 * Disabled-operation codes from the release admission boundary. Today
 * `RELEASE_AUTHORITY_UNAVAILABLE` (503); target `RELEASE.OPERATION.DISABLED`
 * (404) and `RELEASE.AUTHORITY.UNAVAILABLE` (503), decided O-53-4. Clients
 * discriminate by code, never by HTTP status.
 */
export const RELEASE_DISABLED_CODES = Object.freeze([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
] as const);

export interface SupportElevationExpiredEvent {
  readonly correlationId?: string | null;
}

export type SupportElevationExpiredListener = (event: SupportElevationExpiredEvent) => void;

const stepUpListeners = new Set<StepUpRequiredListener>();
const elevationListeners = new Set<SupportElevationExpiredListener>();

export function isStepUpRequiredCode(value: unknown): value is StepUpRequiredCode {
  return typeof value === 'string' && (STEP_UP_REQUIRED_CODES as readonly string[]).includes(value);
}

function sanitizeCorrelationId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  // Correlation ids are opaque request ids; cap length and charset so the
  // dialog can never be used to render attacker-chosen text.
  return /^[A-Za-z0-9._:-]{1,128}$/.test(trimmed) ? trimmed : null;
}

function notify<T>(listeners: Set<(event: T) => void>, event: T): void {
  for (const listener of Array.from(listeners)) {
    try {
      listener(event);
    } catch {
      // A failing subscriber must not break the transport or other subscribers.
    }
  }
}

/** Called by the business transport when NestJS answers a typed step-up code. */
export function emitStepUpRequired(event: {
  code: StepUpRequiredCode;
  correlationId?: string | null;
}): void {
  if (!isStepUpRequiredCode(event?.code)) return;
  notify(
    stepUpListeners,
    Object.freeze({ code: event.code, correlationId: sanitizeCorrelationId(event.correlationId) }),
  );
}

/** Subscribe to step-up requirements; returns an unsubscribe function. */
export function subscribeStepUpRequired(cb: StepUpRequiredListener): () => void {
  stepUpListeners.add(cb);
  return () => {
    stepUpListeners.delete(cb);
  };
}

/** Called when NestJS answers AUTH.SUPPORT_ELEVATION.EXPIRED. */
export function emitSupportElevationExpired(event: SupportElevationExpiredEvent = {}): void {
  notify(
    elevationListeners,
    Object.freeze({ correlationId: sanitizeCorrelationId(event.correlationId) }),
  );
}

/** Subscribe to support-elevation expiry; returns an unsubscribe function. */
export function subscribeSupportElevationExpired(cb: SupportElevationExpiredListener): () => void {
  elevationListeners.add(cb);
  return () => {
    elevationListeners.delete(cb);
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Reads only the typed error code from an Axios-shaped error: the canonical
 * envelope `{ error: { code } }`, else a flat `{ code }`. Never returns the
 * message or any other body field.
 */
export function apiErrorCode(error: unknown): string | null {
  if (!isRecord(error) || !isRecord(error.response) || !isRecord(error.response.data)) return null;
  const body = error.response.data;
  const envelope = isRecord(body.error) ? body.error : null;
  const code = envelope?.code ?? body.code;
  return typeof code === 'string' ? code : null;
}

export function isReleaseDisabledError(error: unknown): boolean {
  const code = apiErrorCode(error);
  return code !== null && (RELEASE_DISABLED_CODES as readonly string[]).includes(code);
}

export function isSupportElevationExpiredError(error: unknown): boolean {
  return apiErrorCode(error) === SUPPORT_ELEVATION_EXPIRED_CODE;
}

/** Test-only: drop every subscriber. */
export function resetStepUpSignalsForTests(): void {
  stepUpListeners.clear();
  elevationListeners.clear();
}
