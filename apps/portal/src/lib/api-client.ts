/**
// DIRECT FETCH: Dead code — legacy API client never imported. See docs/TECH_DEBT.md
 * API client with timeout and retry logic
 */

import { getConfig } from './config';

export interface ApiRequestOptions extends RequestInit {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}

async function fetchWithTimeout(
  url: string,
  options: ApiRequestOptions = {}
): Promise<Response> {
  const config = getConfig();
  const timeout = options.timeout ?? config.api.timeout;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new TimeoutError(`Request timeout after ${timeout}ms`);
    }
    throw error;
  }
}

async function fetchWithRetry(
  url: string,
  options: ApiRequestOptions = {}
): Promise<Response> {
  const config = getConfig();
  const retries = options.retries ?? config.api.retryAttempts;
  const retryDelay = options.retryDelay ?? config.api.retryDelay;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetchWithTimeout(url, options);

      // Don't retry on 4xx errors (client errors)
      if (response.status >= 400 && response.status < 500) {
        return response;
      }

      // Retry on 5xx errors (server errors)
      if (response.status >= 500 && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay * Math.pow(2, attempt)));
        continue;
      }

      return response;
    } catch (error: unknown) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < retries) {
        // Exponential backoff
        await new Promise((resolve) => setTimeout(resolve, retryDelay * Math.pow(2, attempt)));
      }
    }
  }

  throw lastError || new Error('Request failed after retries');
}

export const apiClient = {
  get: (url: string, options?: ApiRequestOptions) =>
    fetchWithRetry(url, { ...options, method: 'GET' }),

  post: (url: string, body?: Record<string, unknown> | unknown[], options?: ApiRequestOptions) =>
    fetchWithRetry(url, {
      ...options,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: (url: string, body?: Record<string, unknown> | unknown[], options?: ApiRequestOptions) =>
    fetchWithRetry(url, {
      ...options,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: (url: string, options?: ApiRequestOptions) =>
    fetchWithRetry(url, { ...options, method: 'DELETE' }),

  patch: (url: string, body?: Record<string, unknown> | unknown[], options?: ApiRequestOptions) =>
    fetchWithRetry(url, {
      ...options,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
};

export { TimeoutError };
