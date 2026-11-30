import axios, { type AxiosInstance } from 'axios';
import { guardResponseShape } from './response-shape-guard';
import { replayDecision, currentReplayBinding } from './client-replay';
import {
  BFF_CSRF_HEADER,
  type AuthenticatedApiClientError,
  type AuthenticatedApiClientOptions,
} from './client-types';
import {
  SAFE_METHODS,
  defaultRequestId,
  defaultSleep,
  isMfaRequired,
  isNetworkError,
  isRecord,
  staleCsrfCandidate,
} from './client-support';

export * from './client-types';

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
