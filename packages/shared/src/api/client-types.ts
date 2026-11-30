import type { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  GeneratedReplayPolicy,
  ReplayBinding,
  ReplayReconcileRequiredError,
  ReplaySessionContext,
} from './replay-policy-guard';

declare module 'axios' {
  interface AxiosRequestConfig {
    _retry?: boolean;
    __coldStartRetry?: boolean;
    /** Public canonical-API ceremony; do not read, refresh, or attach a session. */
    skipAuthentication?: boolean;
    /**
     * FR-011: the generated per-operation client replay policy. Only a
     * generated operation wrapper sets it; absent, a non-safe method is never
     * resent after a 401 refresh or a timeout.
     */
    replayPolicy?: GeneratedReplayPolicy;
    /** FR-011: binding recorded before the first send (null: not capturable). */
    __replayBinding?: ReplayBinding | null;
    /** ADR-005: the CSRF proof was already re-derived once for this request. */
    __csrfRederived?: boolean;
  }
}

export type AuthenticatedApiClientError = AxiosError<unknown>;

export interface AuthenticatedApiClientEvents {
  accessTokenError?: (
    error: unknown,
    config: InternalAxiosRequestConfig,
  ) => void;
  unauthorized?: (error: AuthenticatedApiClientError) => void;
  refreshError?: (error: unknown) => void;
  mfaRequired?: (error: AuthenticatedApiClientError) => void;
  serverError?: (error: AuthenticatedApiClientError) => void;
  coldStartRetry?: (error: AuthenticatedApiClientError) => void;
  networkError?: (error: AuthenticatedApiClientError) => void;
  /** FR-011: a resend was refused; the caller must query the original intent. */
  replayRefused?: (error: ReplayReconcileRequiredError) => void;
}

interface AuthenticatedApiClientCommonOptions {
  baseURL: string;
  timeout: number;
  events?: AuthenticatedApiClientEvents;
  createRequestId?: () => string;
  coldStartRetryDelayMs?: number;
  sleep?: (milliseconds: number) => Promise<void>;
  /**
   * Feature 25 FR-005: reject a 2xx answer that is not JSON (captive portal,
   * proxy HTML, empty or truncated body) with a typed unavailable outcome.
   * Off by default; one request may opt out with `config.expectJson = false`.
   */
  expectJsonResponses?: boolean;
  /**
   * FR-011: principal, tenant/school scope and session generation of the
   * current session. Omitted or null, no non-safe request can bind, so none is
   * ever resent (fail closed).
   */
  getReplaySessionContext?: () =>
    | ReplaySessionContext
    | null
    | undefined
    | Promise<ReplaySessionContext | null | undefined>;
}

/** Native / transitional transport: a provider Bearer token per request. */
export interface AuthenticatedApiClientBearerTransport {
  getAccessToken: (
    config: InternalAxiosRequestConfig,
  ) => Promise<string | null | undefined>;
  refreshAccessToken: () => Promise<string | null | undefined>;
  cookieSession?: undefined;
}

/**
 * ADR-005 portal transport: the opaque HttpOnly `__Host-bp_session` cookie
 * travels with every request (browser-managed; never read by script) and
 * unsafe methods carry the session-bound `x-bp-csrf` value. No Authorization
 * header is ever attached, so a cookie request can never be ambiguous.
 */
export interface AuthenticatedApiClientCookieTransport {
  cookieSession: {
    /** Session-bound CSRF value held in memory only; null when no session is loaded. */
    getCsrfToken: () => string | null | Promise<string | null>;
    /** Rotates the session handle; true when a fresh session is now held. */
    refreshSession: () => Promise<boolean>;
    /**
     * Asked after a successful refresh, before the refused request is replayed on the rotated session. False
     * refuses the replay (e.g. the request was sent as another principal than the one the session now holds): the
     * original 401 is returned. Omitted, every refreshed request may replay.
     */
    mayReplay?: (config: InternalAxiosRequestConfig) => boolean;
    /**
     * Re-reads the session status and returns the CSRF proof bound to the
     * handle the browser now holds (another tab may have rotated it), or null.
     * Absent, a refused proof is never re-derived.
     */
    rederiveCsrfToken?: () => Promise<string | null>;
  };
  getAccessToken?: undefined;
  refreshAccessToken?: undefined;
}

export type AuthenticatedApiClientOptions = AuthenticatedApiClientCommonOptions &
  (
    | AuthenticatedApiClientBearerTransport
    | AuthenticatedApiClientCookieTransport
  );

export const BFF_CSRF_HEADER = 'x-bp-csrf';
