/**
 * Backend API Client
 *
 * Uses Supabase JWT tokens for authentication with the NestJS backend.
 * All requests automatically include the current user's session token.
 */
import axios from 'axios';

// Extend Axios config to include retry flag for 401 loop prevention
declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retry?: boolean;
  }
}
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getConfig } from '../config';
import { prodConsole } from '@/lib/production-logger';

const config = getConfig();

// Backend API URL - use Vite proxy path to avoid CORS issues during development
// In production, this should be configured via VITE_API_URL
const isProd = import.meta.env.PROD;
const baseURL = isProd
  ? (import.meta.env.VITE_API_URL || '/api/v1')
  : '/api/v1'; // Versioned API via Vite proxy (Batch 6.4)

if (!baseURL && isProd) {
  prodConsole.warn('VITE_API_URL not set, defaulting to relative path /api');
}

// Fallback to relative path to allow proxying or same-origin in production if var is missing
const finalBaseURL = baseURL;

export const backendApi = axios.create({
    baseURL: finalBaseURL,
    timeout: config.api.timeout,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add request interceptor to include Supabase JWT token
backendApi.interceptors.request.use(async (config) => {
    // Per-request correlation id for end-to-end trace propagation. The backend
    // LoggingInterceptor honors this inbound X-Request-Id and echoes it back.
    if (!config.headers['X-Request-Id']) {
        config.headers['X-Request-Id'] =
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
                ? crypto.randomUUID()
                : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    try {
        let { data: { session } } = await supabase.auth.getSession();

        // If no session, try refreshing - this handles timing issues during page load
        if (!session) {
            prodConsole.warn('[BackendAPI] No session found, attempting refresh...');
            const refreshResult = await supabase.auth.refreshSession();
            session = refreshResult.data.session;
        }

        if (session?.access_token) {
            config.headers.Authorization = `Bearer ${session.access_token}`;
        } else {
            prodConsole.warn('[BackendAPI] No access token available for request to:', config.url);
        }
    } catch (error) {
        // Log error but don't block the request - let backend handle auth
        prodConsole.warn('[BackendAPI] Failed to get session:', error);
    }

    return config;
});

// Add response interceptor for error handling and data unwrapping
backendApi.interceptors.response.use(
    (response) => {
        // If the backend wrapped the response in {success, data, meta} format, unwrap it
        const serverData = response.data;
        if (serverData && typeof serverData === 'object' && 'success' in serverData && 'data' in serverData) {
            // Keep pagination metadata beside the unwrapped payload. Dropping it
            // made callers mistake a single backend page for the complete list.
            const meta = 'meta' in serverData ? serverData.meta : undefined;
            return { ...response, data: serverData.data, meta };
        }
        // Otherwise return as-is
        return response;
    },
    async (error) => {
        // The tenant requires MFA and this principal has no verified factor.
        // MfaPolicyGuard 403s every route except the enrolment endpoints, so
        // without this the user would just see errors everywhere with no way to
        // understand or fix it. Route them to the setup page instead — that
        // page's own calls are on the guard's allowlist, so it loads.
        const mfaBlocked =
            error.response?.status === 403 &&
            (error.response?.data?.code === 'MFA_REQUIRED' ||
                error.response?.data?.data?.code === 'MFA_REQUIRED');
        if (mfaBlocked && typeof window !== 'undefined') {
            const target = '/security/mfa';
            if (window.location.pathname !== target) {
                window.location.assign(target);
            }
            return Promise.reject(error);
        }

        // Handle auth errors (401/403)
        if (error.response?.status === 401 && error.config && !error.config._retry) {
            prodConsole.warn('[BackendAPI] Unauthorized request - session may have expired');

            // Mark as retried to prevent infinite loop
            error.config._retry = true;

            // Attempt to refresh the session
            try {
                const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();

                if (session && !refreshError) {
                    // Retry the original request with new token
                    const originalRequest = error.config;
                    originalRequest.headers.Authorization = `Bearer ${session.access_token}`;
                    // Reuse this instance so the successful retry is unwrapped
                    // exactly like the original request. Global axios bypasses
                    // the response interceptor and leaks {success,data,meta}.
                    return backendApi(originalRequest);
                }
            } catch (refreshError) {
                prodConsole.error('[BackendAPI] Failed to refresh session:', refreshError);
            }
        }

        // Handle server errors (500-599)
        if (error.response?.status >= 500) {
            const { method, url } = error.config || {};
            prodConsole.error(`[BackendAPI] Server error: ${method?.toUpperCase()} ${url} → ${error.response.status}`, error.response.data);
            toast.error('Something went wrong. Our team has been notified.');
        }

        // Handle cold start / network errors — retry once after 5s
        // Render free tier spins down after inactivity (30-50s cold start)
        const isTimeout = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
        const isNetworkError = error.code === 'ERR_NETWORK' || !error.response;
        const isRetryable = isTimeout || isNetworkError;
        const alreadyRetried = error.config?.__coldStartRetry;

        if (isRetryable && !alreadyRetried && error.config) {
            prodConsole.warn('[BackendAPI] Server unreachable — retrying in 5s (cold start?)');
            await new Promise(resolve => setTimeout(resolve, 5000));
            error.config.__coldStartRetry = true;
            return backendApi(error.config);
        }

        // Network error after retry exhausted
        if (isNetworkError) {
            toast.error('Connection lost. Check your internet and retry.');
        }

        return Promise.reject(error);
    }
);

/**
 * Checks the health of the Supabase backend.
 * Used by EnvironmentSetupBanner.
 */
export async function checkBackendHealth(timeoutMs = 3000): Promise<boolean> {
    const url = import.meta.env.VITE_SUPABASE_URL ??
          (import.meta.env.VITE_SUPABASE_PROJECT_ID
            ? `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co`
            : undefined);

    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    if (!url || !key) return false;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(`${url}/auth/v1/health`, {
            method: 'HEAD',
            signal: controller.signal,
            headers: {
                'apikey': key,
            },
        });
        clearTimeout(timeout);
        return response.ok;
    } catch {
        clearTimeout(timeout);
        return false;
    }
}
