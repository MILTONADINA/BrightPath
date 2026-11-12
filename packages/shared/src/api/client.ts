import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';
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

export interface AuthenticatedApiClientOptions {
  baseURL: string;
  timeout: number;
  getAccessToken: (
    config: InternalAxiosRequestConfig,
  ) => Promise<string | null | undefined>;
  refreshAccessToken: () => Promise<string | null | undefined>;
  events?: AuthenticatedApiClientEvents;
  createRequestId?: () => string;
  coldStartRetryDelayMs?: number;
  sleep?: (milliseconds: number) => Promise<void>;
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

      if (
        error.response?.status === 401 &&
        error.config &&
        !error.config._retry &&
        !error.config.skipAuthentication
      ) {
        options.events?.unauthorized?.(error);
        error.config._retry = true;

        let accessToken: string | null | undefined;
        try {
          accessToken = await options.refreshAccessToken();
        } catch (refreshError) {
          options.events?.refreshError?.(refreshError);
          return Promise.reject(refreshError);
        }
        if (accessToken) {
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
          error.config.headers.Authorization = `Bearer ${accessToken}`;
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
