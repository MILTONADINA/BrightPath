/**
 * Backend API Client
 *
 * Uses Supabase JWT tokens for authentication with the NestJS backend.
 * All requests automatically include the current user's session token.
 */
import { createAuthenticatedApiClient } from '@brightpath/shared/api';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getConfig } from '../config';
import { prodConsole } from '@/lib/production-logger';
import { addCSRFHeader } from '../csrf';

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

async function getSupabaseAccessToken(requestConfig: { url?: string }) {
    let { data: { session } } = await supabase.auth.getSession();

    // If no session, try refreshing - this handles timing issues during page load
    if (!session) {
        prodConsole.warn('[BackendAPI] No session found, attempting refresh...');
        const refreshResult = await supabase.auth.refreshSession();
        session = refreshResult.data.session;
    }

    if (!session?.access_token) {
        prodConsole.warn('[BackendAPI] No access token available for request to:', requestConfig.url);
    }
    return session?.access_token;
}

async function refreshSupabaseAccessToken() {
    const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();
    return session && !refreshError ? session.access_token : null;
}

export const backendApi = createAuthenticatedApiClient({
    baseURL: finalBaseURL,
    timeout: config.api.timeout,
    getAccessToken: getSupabaseAccessToken,
    refreshAccessToken: refreshSupabaseAccessToken,
    events: {
        accessTokenError: (error) => {
            // Do not block the request; let the backend enforce auth.
            prodConsole.warn('[BackendAPI] Failed to get session:', error);
        },
        unauthorized: () => {
            prodConsole.warn('[BackendAPI] Unauthorized request - session may have expired');
        },
        refreshError: (error) => {
            prodConsole.error('[BackendAPI] Failed to refresh session:', error);
        },
        mfaRequired: () => {
            // MfaPolicyGuard allows the enrolment page itself, avoiding a loop.
            const target = '/security/mfa';
            if (typeof window !== 'undefined' && window.location.pathname !== target) {
                window.location.assign(target);
            }
        },
        serverError: (error) => {
            const { method, url } = error.config || {};
            prodConsole.error(
                `[BackendAPI] Server error: ${method?.toUpperCase()} ${url} → ${error.response?.status}`,
                error.response?.data,
            );
            toast.error('Something went wrong. Our team has been notified.');
        },
        coldStartRetry: () => {
            prodConsole.warn('[BackendAPI] Server unreachable — retrying in 5s (cold start?)');
        },
        networkError: () => {
            toast.error('Connection lost. Check your internet and retry.');
        },
    },
});

/**
 * CSRF interceptor — attaches the CSRF token to every request.
 */
backendApi.interceptors.request.use(async (config) => {
  const extra = await addCSRFHeader(config.headers);
  if (extra) config.headers = { ...config.headers, ...extra };
  return config;
});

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
