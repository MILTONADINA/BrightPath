import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
import { guardResponseShape } from './response-shape-guard';
import {
  captureReplayBinding,
  decideClientReplay,
  type ClientReplayTrigger,
  type GeneratedReplayPolicy,
  type ReplayBinding,
  type ReplayDecision,
  type ReplayReconcileRequiredError,
  type ReplaySessionContext,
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
const SAFE_METHODS = new Set(['get', 'head']);

function defaultRequestId(): string {
  return typeof globalThis.crypto !== 'undefined' &&
    'randomUUID' in globalThis.crypto
    ? globalThis.crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isMfaRequired(error: AuthenticatedApiClientError): boolean {
  if (error.response?.status !== 403 || !isRecord(error.response.data)) {
    return false;
  }

  const responseData = error.response.data;
  return (
    responseData.code === 'MFA_REQUIRED' ||
    (isRecord(responseData.data) && responseData.data.code === 'MFA_REQUIRED')
  );
}

function headerOf(
  config: InternalAxiosRequestConfig,
  name: string,
): unknown {
  const headers = config.headers as
    | (Record<string, unknown> & { get?: (name: string) => unknown })
    | undefined;
  return typeof headers?.get === 'function' ? headers.get(name) : headers?.[name];
}

/**
 * ADR-005 / feature 42 FR-008: the BFF refuses a missing or stale CSRF proof
 * before any effect with a generic 403 whose code is the unregistered status
 * fallback FORBIDDEN (bff-http-policy.helper.ts deny(); side-state-code
 * fallback). Returns the proof this request sent when the refusal can be a
 * stale proof: an unsafe cookie request, not yet re-derived, answered 403
 * FORBIDDEN. A structured 403 (MFA_REQUIRED, a domain authority code) is
 * never one.
 */
function staleCsrfCandidate(error: AuthenticatedApiClientError): string | null {
  const config = error.config;
  if (!config || error.response?.status !== 403) return null;
  if (config.__csrfRederived || config.skipAuthentication) return null;
  if (SAFE_METHODS.has((config.method ?? 'get').toLowerCase())) return null;
  const data = error.response.data;
  const code = isRecord(data)
    ? isRecord(data.error)
      ? data.error.code
      : data.code
    : undefined;
  if (code !== 'FORBIDDEN') return null;
  const sent = headerOf(config, BFF_CSRF_HEADER);
  return typeof sent === 'string' && sent !== '' ? sent : null;
}

function isNetworkError(error: AuthenticatedApiClientError): boolean {
  return error.code === 'ERR_NETWORK' || !error.response;
}

function idempotencyKeyOf(
  config: InternalAxiosRequestConfig,
): string | undefined {
  const headers = config.headers as
    | (Record<string, unknown> & { get?: (name: string) => unknown })
    | undefined;
  const read = (name: string): unknown =>
    typeof headers?.get === 'function' ? headers.get(name) : headers?.[name];
  const value = read('Idempotency-Key') ?? read('X-Idempotency-Key');
  return typeof value === 'string' && value !== '' ? value : undefined;
}

async function currentReplayBinding(
  options: AuthenticatedApiClientOptions,
  config: InternalAxiosRequestConfig,
): Promise<ReplayBinding | null> {
  try {
    const session = await options.getReplaySessionContext?.();
    return captureReplayBinding(
      config.replayPolicy,
      session,
      idempotencyKeyOf(config),
      config.data,
    );
  } catch {
    return null;
  }
}

/** FR-011: may this request be resent for the trigger? */
async function replayDecision(
  options: AuthenticatedApiClientOptions,
  trigger: ClientReplayTrigger,
  config: InternalAxiosRequestConfig,
  cause: unknown,
): Promise<ReplayDecision> {
  const decision = decideClientReplay({
    trigger,
    method: config.method,
    policy: config.replayPolicy,
    original: config.__replayBinding,
    current: config.__replayBinding
      ? await currentReplayBinding(options, config)
      : null,
    cause,
  });
  if (decision.action === 'RECONCILE') {
    options.events?.replayRefused?.(decision.error);
  }
  return decision;
}

/**
 * Creates the shared Axios/JWT transport. Product-specific auth storage,
 * observability, UI feedback, and navigation stay behind injected adapters.
 */
export function createAuthenticatedApiClient(
  options: AuthenticatedApiClientOptions,
): AxiosInstance {
  const client = axios.create({
    baseURL: options.baseURL,
    timeout: options.timeout,
    headers: { 'Content-Type': 'application/json' },
  });

  client.interceptors.request.use(async (config) => {
    if (!config.headers['X-Request-Id']) {
      config.headers['X-Request-Id'] =
        options.createRequestId?.() ?? defaultRequestId();
    }

    if (config.skipAuthentication) return config;

    if (options.cookieSession) {
      const cookieSession = options.cookieSession;
      config.withCredentials = true;
      delete config.headers.Authorization;
      if (!SAFE_METHODS.has((config.method ?? 'get').toLowerCase())) {
        try {
          const csrf = await cookieSession.getCsrfToken();
          if (csrf) config.headers[BFF_CSRF_HEADER] = csrf;
        } catch (error) {
          options.events?.accessTokenError?.(error, config);
          return Promise.reject(error);
        }
      }
      return config;
    }

    try {
      const accessToken = await options.getAccessToken(config);
      if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
      }
    } catch (error) {
      options.events?.accessTokenError?.(error, config);
      return Promise.reject(error);
    }

    // FR-011: record the binding once, before the first send; a resend keeps
    // the original so a changed principal/scope/body/session is detected.
    if (config.__replayBinding === undefined) {
      config.__replayBinding = config.replayPolicy
        ? await currentReplayBinding(options, config)
        : null;
    }

    return config;
  });

  client.interceptors.response.use(
    (response) => {
      guardResponseShape(response, options.expectJsonResponses ?? false);
      const serverData: unknown = response.data;
      if (
        isRecord(serverData) &&
        'success' in serverData &&
        'data' in serverData
      ) {
        const meta = 'meta' in serverData ? serverData.meta : undefined;
        return { ...response, data: serverData.data, meta };
      }
      return response;
    },
    async (error: AuthenticatedApiClientError) => {
      if (isMfaRequired(error)) {
        options.events?.mfaRequired?.(error);
        return Promise.reject(error);
      }

      const rederive = options.cookieSession?.rederiveCsrfToken;
      const staleProof = rederive ? staleCsrfCandidate(error) : null;
      if (rederive && staleProof && error.config) {
        // Another tab rotated the handle: re-derive the proof once from the
        // session status. Only a changed proof means this one was stale; the
        // request is then resent only as its replay policy allows (FR-011).
        error.config.__csrfRederived = true;
        let fresh: string | null;
        try {
          fresh = await rederive();
        } catch {
          return Promise.reject(error);
        }
        if (!fresh || fresh === staleProof) return Promise.reject(error);
        if (options.cookieSession?.mayReplay?.(error.config) === false) {
          return Promise.reject(error);
        }
        const decision = await replayDecision(
          options,
          'CSRF_REFRESH',
          error.config,
          error,
        );
        if (decision.action === 'RECONCILE') {
          return Promise.reject(decision.error);
        }
        delete error.config.headers[BFF_CSRF_HEADER];
        return client(error.config);
      }

      if (
        error.response?.status === 401 &&
        error.config &&
        !error.config._retry &&
        !error.config.skipAuthentication
      ) {
        options.events?.unauthorized?.(error);
        error.config._retry = true;

        let accessToken: string | null | undefined;
        let refreshed = false;
        try {
          if (options.cookieSession) {
            // ADR-005: the BFF refreshes its HttpOnly session; no browser token.
            refreshed = await options.cookieSession.refreshSession();
          } else {
            accessToken = await options.refreshAccessToken();
            refreshed = Boolean(accessToken);
          }
        } catch (refreshError) {
          options.events?.refreshError?.(refreshError);
          return Promise.reject(refreshError);
        }
        if (refreshed) {
          if (options.cookieSession?.mayReplay?.(error.config) === false) {
            return Promise.reject(error);
          }
          // FR-011: the 401 may follow a committed effect. A non-safe request
          // is replayed only per its generated AFTER_REFRESH policy with an
          // unchanged binding; otherwise the caller reconciles.
          const decision = await replayDecision(
            options,
            'HTTP_401',
            error.config,
            error,
          );
          if (decision.action === 'RECONCILE') {
            return Promise.reject(decision.error);
          }
          if (options.cookieSession) {
            delete error.config.headers[BFF_CSRF_HEADER];
          } else {
            error.config.headers.Authorization = `Bearer ${accessToken}`;
          }
          return client(error.config);
        }
      }

      if (error.response?.status && error.response.status >= 500) {
        options.events?.serverError?.(error);
      }

      const timeout =
        error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      const networkError = isNetworkError(error);
      const retryable = timeout || networkError;

      if (retryable && !error.config?.__coldStartRetry && error.config) {
        // FR-011: a timeout may follow a possible effect. A non-safe request is
        // resent only per its generated AFTER_DELAY policy, with the binding
        // re-checked after the delay; otherwise the caller reconciles.
        const before = await replayDecision(
          options,
          'TIMEOUT',
          error.config,
          error,
        );
        if (before.action === 'RECONCILE') {
          if (networkError) options.events?.networkError?.(error);
          return Promise.reject(before.error);
        }
        options.events?.coldStartRetry?.(error);
        await (options.sleep ?? defaultSleep)(
          options.coldStartRetryDelayMs ?? 5_000,
        );
        const after = await replayDecision(
          options,
          'TIMEOUT',
          error.config,
          error,
        );
        if (after.action === 'RECONCILE') {
          return Promise.reject(after.error);
        }
        error.config.__coldStartRetry = true;
        return client(error.config);
      }

      if (networkError) {
        options.events?.networkError?.(error);
      }

      return Promise.reject(error);
    },
  );

  return client;
}
