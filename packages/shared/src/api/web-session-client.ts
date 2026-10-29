import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** One CSRF re-probe per request after a stale-value refusal. */
    __csrfRetry?: boolean;
  }
}

/** Methods that never carry the session-bound CSRF value (ADR-005 §6). */
const SAFE_METHODS = new Set(['get', 'head', 'options']);
/** The backend's generic refusal for a cookie request policy failure. */
const POLICY_REFUSAL = 'Web session request refused';

/**
 * Pre-session operations (OpenAPI `x-bff-auth-refusal-statuses`, R-LL2): a 401
 * or 403 there refuses the credential or link just sent, e.g. a wrong
 * password. It never means the session expired, so no refresh or retry runs.
 */
const PRE_SESSION_PATH =
  /^\/auth\/web-session\/(login|recovery\/(request|complete)|setup\/complete|invitation\/(preview|accept))$/;

export type WebSessionApiClientError = AxiosError<unknown>;

export interface WebSessionApiClientEvents {
  unauthorized?: (error: WebSessionApiClientError) => void;
  refreshError?: (error: unknown) => void;
  mfaRequired?: (error: WebSessionApiClientError) => void;
  serverError?: (error: WebSessionApiClientError) => void;
  coldStartRetry?: (error: WebSessionApiClientError) => void;
  networkError?: (error: WebSessionApiClientError) => void;
}

export interface WebSessionApiClientOptions {
  /** Same-origin path such as `/api/v1`; never an absolute or protocol-relative URL. */
  baseURL: string;
  timeout: number;
  /** In-memory session-bound CSRF value; may obtain it from the CSRF probe. */
  getCsrfToken: () => Promise<string | null>;
  /** Re-read the CSRF value after another tab rotated the shared cookie. */
  reloadCsrfToken: () => Promise<string | null>;
  /** Single-flight session refresh; resolves false when no session remains. */
  refreshSession: () => Promise<boolean>;
  events?: WebSessionApiClientEvents;
  createRequestId?: () => string;
  coldStartRetryDelayMs?: number;
  sleep?: (milliseconds: number) => Promise<void>;
}

function defaultRequestId(): string {
  return typeof globalThis.crypto !== 'undefined' &&
    'randomUUID' in globalThis.crypto
    ? globalThis.crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function errorCode(data: unknown): unknown {
  if (!isRecord(data)) return undefined;
  if ('code' in data) return data.code;
  if (isRecord(data.error) && 'code' in data.error) return data.error.code;
  if (isRecord(data.data) && 'code' in data.data) return data.data.code;
  return undefined;
}

function errorMessage(data: unknown): unknown {
  if (!isRecord(data)) return undefined;
  if (isRecord(data.error) && 'message' in data.error)
    return data.error.message;
  return data.message;
}

/** True when a same-origin API path (without the base URL) is pre-session. */
export function isPreSessionApiPath(path: string): boolean {
  return PRE_SESSION_PATH.test(path);
}

function isPreSessionRequest(config: InternalAxiosRequestConfig): boolean {
  const path = (config.url ?? '').split(/[?#]/, 1)[0];
  const relative =
    config.baseURL && path.startsWith(config.baseURL)
      ? path.slice(config.baseURL.length)
      : path;
  return isPreSessionApiPath(relative);
}

function isUnsafe(config: InternalAxiosRequestConfig): boolean {
  return !SAFE_METHODS.has((config.method ?? 'get').toLowerCase());
}

/** Only a same-origin path keeps the HttpOnly cookie on its own host. */
export function assertSameOriginApiBase(baseURL: string): string {
  if (
    typeof baseURL !== 'string' ||
    !baseURL.startsWith('/') ||
    baseURL.startsWith('//') ||
    baseURL.includes('\\') ||
    /[\s?#]/.test(baseURL)
  ) {
    throw new Error('Web session transport requires a same-origin API path');
  }
  return baseURL;
}

/**
 * ADR-005 / INV-SEC-028 portal transport: the same-origin `/api` path, the
 * browser-managed HttpOnly session cookie and the session-bound CSRF header.
 * It never sends an Authorization header (one browser request may not carry
 * both credentials) and holds no provider token. A 401 triggers one
 * single-flight session refresh and one retry; a stale-CSRF refusal triggers
 * one CSRF re-probe and one retry. Both refusals happen before any effect.
 */
export function createWebSessionApiClient(
  options: WebSessionApiClientOptions,
): AxiosInstance {
  const client = axios.create({
    baseURL: assertSameOriginApiBase(options.baseURL),
    timeout: options.timeout,
    headers: { 'Content-Type': 'application/json' },
    // Same-origin requests carry the host-only cookie without opting into
    // cross-origin credentials; a misrouted absolute URL then carries none.
    withCredentials: false,
  });

  client.interceptors.request.use(async (config) => {
    if (!config.headers['X-Request-Id']) {
      config.headers['X-Request-Id'] =
        options.createRequestId?.() ?? defaultRequestId();
    }
    // A stray caller-supplied provider credential is removed, never forwarded.
    config.headers.delete?.('Authorization');
    delete (config.headers as Record<string, unknown>).Authorization;
    delete (config.headers as Record<string, unknown>).authorization;
    if (isUnsafe(config)) {
      const csrf = await options.getCsrfToken();
      if (csrf) config.headers['X-BP-CSRF'] = csrf;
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
    async (error: WebSessionApiClientError) => {
      const config = error.config;
      const status = error.response?.status;
      if (status === 403 && errorCode(error.response?.data) === 'MFA_REQUIRED') {
        options.events?.mfaRequired?.(error);
        return Promise.reject(error);
      }
      if (
        status === 403 &&
        config &&
        isUnsafe(config) &&
        !config.__csrfRetry &&
        errorMessage(error.response?.data) === POLICY_REFUSAL
      ) {
        // Another tab may have rotated the shared cookie: refusal precedes
        // any effect, so one re-probe and one retry are safe.
        config.__csrfRetry = true;
        const csrf = await options.reloadCsrfToken();
        if (csrf) return client(config);
        return Promise.reject(error);
      }
      if (
        status === 401 &&
        config &&
        !config._retry &&
        !isPreSessionRequest(config)
      ) {
        options.events?.unauthorized?.(error);
        config._retry = true;
        let refreshed = false;
        try {
          refreshed = await options.refreshSession();
        } catch (refreshError) {
          options.events?.refreshError?.(refreshError);
          return Promise.reject(refreshError);
        }
        if (refreshed) return client(config);
        return Promise.reject(error);
      }
      if (status !== undefined && status >= 500) {
        options.events?.serverError?.(error);
      }
      const timeout =
        error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      const networkError = error.code === 'ERR_NETWORK' || !error.response;
      if ((timeout || networkError) && config && !config.__coldStartRetry) {
        options.events?.coldStartRetry?.(error);
        await (options.sleep ?? defaultSleep)(
          options.coldStartRetryDelayMs ?? 5_000,
        );
        config.__coldStartRetry = true;
        return client(config);
      }
      if (networkError) options.events?.networkError?.(error);
      return Promise.reject(error);
    },
  );

  return client;
}

function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
