import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    _retry?: boolean;
    __coldStartRetry?: boolean;
    /** Public canonical-API ceremony; do not read, refresh, or attach a session. */
    skipAuthentication?: boolean;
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
}

export interface AuthenticatedApiClientOptions {
  baseURL: string;
  timeout: number;
  getAccessToken: (
    config: InternalAxiosRequestConfig,
  ) => Promise<string | null | undefined>;
  refreshAccessToken: () => Promise<string | null | undefined>;
  /**
   * Cookie-session transports (ADR-005 BFF): on a 401, rotate the server-side
   * session and retry once without a bearer header. Resolves true when the
   * request may be retried. When set, refreshAccessToken is not consulted.
   */
  refreshSession?: () => Promise<boolean>;
  events?: AuthenticatedApiClientEvents;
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

        try {
          if (options.refreshSession) {
            if (!(await options.refreshSession())) return Promise.reject(error);
            return client(error.config);
          }
          const accessToken = await options.refreshAccessToken();
          if (accessToken) {
            error.config.headers.Authorization = `Bearer ${accessToken}`;
            return client(error.config);
          }
        } catch (refreshError) {
          options.events?.refreshError?.(refreshError);
          return Promise.reject(refreshError);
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
        options.events?.coldStartRetry?.(error);
        await (options.sleep ?? defaultSleep)(
          options.coldStartRetryDelayMs ?? 5_000,
        );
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
