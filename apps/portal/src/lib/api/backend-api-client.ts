/**
 * Backend API Client
 *
 * Production (ADR-005 BFF): same-origin /api with the opaque HttpOnly session
 * cookie and the in-memory CSRF header; no provider bearer is ever attached.
 * Legacy (VITE_BFF_WEB_SESSION=false): Supabase JWT bearer tokens.
 */
import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { createAuthenticatedApiClient } from '@brightpath/shared/api';
import { toast } from 'sonner';
import { supabase } from '@/lib/auth/supabase-client';
import {
  BFF_API_BASE,
  BFF_CSRF_HEADER,
  bffRefresh,
  getBffCsrfToken,
  isBffWebSessionEnabled,
  redirectToBffSignIn,
  refreshBffCsrf,
} from '@/lib/auth/bff-web-session';
import { getConfig } from '../config';
import { prodConsole } from '@/lib/production-logger';

const config = getConfig();
const bffSession = isBffWebSessionEnabled();

// Backend API URL - use Vite proxy path to avoid CORS issues during development
// In production, this should be configured via VITE_API_URL
const isProd = import.meta.env.PROD;
// The BFF session cookie is first-party only, so the cookie transport always
// goes through the same-origin /api rewrite, never a cross-origin VITE_API_URL.
const baseURL = bffSession
  ? BFF_API_BASE
  : isProd
    ? (import.meta.env.VITE_API_URL || '/api/v1')
    : '/api/v1'; // Versioned API via Vite proxy (Batch 6.4)

if (!baseURL && isProd) {
  prodConsole.warn('VITE_API_URL not set, defaulting to relative path /api');
}

// Fallback to relative path to allow proxying or same-origin in production if var is missing
const finalBaseURL = baseURL;

async function noBrowserBearer(): Promise<null> {
  return null;
}

async function refreshBffOrSignIn(): Promise<boolean> {
  const refreshed = await bffRefresh();
  if (!refreshed) redirectToBffSignIn();
  return refreshed;
}

async function getSupabaseAccessToken(requestConfig: { url?: string }) {
    const {
        data: initialSessionData,
        error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    let session = initialSessionData.session;

    // If no session, try refreshing - this handles timing issues during page load
    if (!session) {
        prodConsole.warn('[BackendAPI] No session found, attempting refresh...');
        const refreshResult = await supabase.auth.refreshSession();
        if (refreshResult.error) throw refreshResult.error;
        session = refreshResult.data.session;
    }

    if (!session?.access_token) {
        prodConsole.warn('[BackendAPI] No access token available for request to:', requestConfig.url);
    }
    return session?.access_token;
}

async function refreshSupabaseAccessToken() {
    const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) throw refreshError;
    return session?.access_token ?? null;
}

function redirectToMfa(): void {
    // MfaPolicyGuard allows the enrolment page itself, avoiding a loop.
    const target = '/security/mfa';
    if (typeof window !== 'undefined' && window.location.pathname !== target) {
        window.location.assign(target);
    }
}

function hasCanonicalMfaError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false;
    const response = (error as { response?: { status?: number; data?: unknown } }).response;
    if (response?.status !== 403 || typeof response.data !== 'object' || response.data === null) {
        return false;
    }
    const envelopeError = (response.data as { error?: unknown }).error;
    return typeof envelopeError === 'object' && envelopeError !== null &&
        (envelopeError as { code?: unknown }).code === 'MFA_REQUIRED';
}

// SubscriptionGuard denies a lapsed tenant with HTTP 402 + code SUBSCRIPTION.INACTIVE.
// Billing pages and the explanation page make their own calls, so never
// redirect away from them (avoids loops).
const SUBSCRIPTION_SAFE_PATHS = [
    '/subscription-required', '/settings/billing', '/finance/subscription-billing', '/owner/billing',
];

function redirectToSubscriptionRequired(): void {
    if (typeof window === 'undefined') return;
    const here = window.location.pathname;
    if (SUBSCRIPTION_SAFE_PATHS.some((path) => here === path || here.startsWith(path + '/'))) return;
    window.location.assign('/subscription-required');
}

// 402 is not unique to SubscriptionGuard (a declined fee payment is also 402,
// PAYMENT.INSUFFICIENT_FUNDS), so match the guard's stable envelope code only.
const SUBSCRIPTION_INACTIVE_CODE = 'SUBSCRIPTION.INACTIVE';

function isSubscriptionInactive(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false;
    const response = (error as { response?: { status?: number; data?: unknown } }).response;
    if (response?.status !== 402 || typeof response.data !== 'object' || response.data === null) {
        return false;
    }
    const envelopeError = (response.data as { error?: unknown }).error;
    return typeof envelopeError === 'object' && envelopeError !== null &&
        (envelopeError as { code?: unknown }).code === SUBSCRIPTION_INACTIVE_CODE;
}

export const backendApi = createAuthenticatedApiClient({
    baseURL: finalBaseURL,
    timeout: config.api.timeout,
    getAccessToken: bffSession ? noBrowserBearer : getSupabaseAccessToken,
    refreshAccessToken: bffSession ? noBrowserBearer : refreshSupabaseAccessToken,
    refreshSession: bffSession ? refreshBffOrSignIn : undefined,
    events: {
        accessTokenError: (error) => {
            prodConsole.warn('[BackendAPI] Failed to get session:', error);
        },
        unauthorized: () => {
            prodConsole.warn('[BackendAPI] Unauthorized request - session may have expired');
        },
        refreshError: (error) => {
            prodConsole.error('[BackendAPI] Failed to refresh session:', error);
        },
        mfaRequired: () => {
            redirectToMfa();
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

const NETWORK_RETRYABLE_READ_METHODS = new Set(['get', 'head', 'options']);

// The shared transport's cold-start retry uses __coldStartRetry as its replay
// marker. Pre-mark mutations so an ambiguous network failure is returned to the
// caller instead of replaying a payment, message, or other side effect.
backendApi.interceptors.request.use((requestConfig) => {
    const method = (requestConfig.method ?? 'get').toLowerCase();
    if (!NETWORK_RETRYABLE_READ_METHODS.has(method)) {
        requestConfig.__coldStartRetry = true;
    }
    const impersonationToken = typeof sessionStorage === 'undefined'
        ? null
        : sessionStorage.getItem('impersonation_token');
    if (impersonationToken) {
        if (typeof requestConfig.headers.set === 'function') {
            requestConfig.headers.set('X-Impersonation-Token', impersonationToken);
        } else {
            requestConfig.headers['X-Impersonation-Token'] = impersonationToken;
        }
    }
    return requestConfig;
});

// Cookie transport: send the session-bound CSRF value (memory only) on every
// unsafe request, and let the browser attach the first-party session cookie.
if (bffSession) {
    backendApi.defaults.withCredentials = true;
    backendApi.interceptors.request.use((requestConfig) => {
        const method = (requestConfig.method ?? 'get').toLowerCase();
        const csrfToken = getBffCsrfToken();
        if (csrfToken && !NETWORK_RETRYABLE_READ_METHODS.has(method)) {
            requestConfig.headers.set(BFF_CSRF_HEADER, csrfToken);
        }
        return requestConfig;
    });
}

// The shared transport also accepts older error shapes. The NestJS exception
// filter's canonical envelope is { error: { code } }, so keep this portal-side
// compatibility interceptor until all generated/shared clients consume it.
// Replay marker on the request config (like __coldStartRetry). A WeakSet cannot
// work here: the retry is a new config object after axios merges it again.
type CsrfRetryConfig = InternalAxiosRequestConfig & { __csrfRetried?: boolean };

/**
 * Another tab rotates the shared cookie session, which makes this tab's CSRF
 * value stale, so an unsafe request is refused with 403. Re-read the
 * session-bound value once and retry, but only when it actually changed. A
 * refused retry fails: the marker is set before replay, so there is no second
 * re-read even if the value keeps changing.
 */
async function retryWithFreshCsrf(error: unknown): Promise<unknown> {
    if (!axios.isAxiosError(error) || error.response?.status !== 403 || !error.config) {
        throw error;
    }
    const config: CsrfRetryConfig = error.config;
    const method = (config.method ?? 'get').toLowerCase();
    if (NETWORK_RETRYABLE_READ_METHODS.has(method) || config.__csrfRetried === true) throw error;
    const headers = config.headers instanceof AxiosHeaders ? config.headers : new AxiosHeaders(config.headers);
    const sent = headers.get(BFF_CSRF_HEADER);
    const fresh = await refreshBffCsrf().catch(() => null);
    if (fresh === null || fresh === sent) throw error;
    config.__csrfRetried = true;
    headers.set(BFF_CSRF_HEADER, fresh);
    config.headers = headers;
    return backendApi.request(config);
}

backendApi.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
        if (hasCanonicalMfaError(error)) redirectToMfa();
        if (isSubscriptionInactive(error)) redirectToSubscriptionRequired();
        if (bffSession) return retryWithFreshCsrf(error);
        return Promise.reject(error);
    },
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
