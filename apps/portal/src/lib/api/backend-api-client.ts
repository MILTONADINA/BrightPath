/**
 * Backend API Client
 *
 * FR-005 (feature 82, ADR-005, CLAUDE.md rule 3):
 * - BFF mode (the only production mode): same-origin `/api/v1`, the opaque
 *   HttpOnly session cookie (`withCredentials`) and the session-bound
 *   `X-BP-CSRF` header on unsafe methods. No `Authorization` header is ever
 *   sent and supabase-js is never touched.
 * - supabase-direct mode: the documented dev/test-only transitional path that
 *   attaches the browser provider session's Bearer token (release blocker).
 */
import { createAuthenticatedApiClient } from '@brightpath/shared/api';
import type { InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';
import { supabase } from '@/lib/auth/supabase-client';
import { emitStepUpRequired, emitSupportElevationExpired } from '@/lib/api/step-up-signal';
import {
    applyBffSessionCredentials,
    BFF_SAME_ORIGIN_API_BASE,
    BFF_SESSION_RETRY_FLAG,
    isBffUnauthorized,
    isUnsafeMethod,
    stepUpFromError,
    supportElevationExpiryFromError,
} from '@/lib/bff/bff-transport';
import { getBffAuthAdapter } from '@/lib/bff/web-session/auth-adapter';
import { isBffSessionMode } from '@/lib/bff/web-session/session-mode.config';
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

// Fallback to relative path to allow proxying or same-origin in production if var is missing.
// BFF mode is same-origin only: the session cookie is never sent cross-origin.
const BFF_MODE = isBffSessionMode();
const finalBaseURL = BFF_MODE ? BFF_SAME_ORIGIN_API_BASE : baseURL;

/** BFF mode: the browser holds no provider token, so none is ever attached. */
async function noProviderToken(): Promise<null> {
    return null;
}

/** In-memory CSRF value; after a reload GET status re-derives it. */
async function bffCsrfToken(method: string | undefined): Promise<string | null> {
    if (!isUnsafeMethod(method)) return null;
    const adapter = getBffAuthAdapter();
    const known = adapter.csrfToken();
    if (known !== null) return known;
    try {
        await adapter.currentPrincipal();
    } catch {
        // Fail closed: send no CSRF value; the backend refuses the request.
        return null;
    }
    return adapter.csrfToken();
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
    getAccessToken: BFF_MODE ? noProviderToken : getSupabaseAccessToken,
    // BFF mode never retries with a token: the 401 replay below rotates the
    // cookie session through the web-session refresh endpoint instead.
    refreshAccessToken: BFF_MODE ? noProviderToken : refreshSupabaseAccessToken,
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
backendApi.interceptors.request.use(async (requestConfig) => {
    const method = (requestConfig.method ?? 'get').toLowerCase();
    if (BFF_MODE) {
        applyBffSessionCredentials(requestConfig, await bffCsrfToken(method));
    }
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

type BffRetryConfig = InternalAxiosRequestConfig & { [BFF_SESSION_RETRY_FLAG]?: boolean };

/** BFF mode: one cookie-session refresh, then one replay of the 401'd request. */
async function replayAfterBffRefresh(error: unknown): Promise<unknown> {
    const config = (error as { config?: BffRetryConfig }).config;
    if (!config || config.skipAuthentication || config[BFF_SESSION_RETRY_FLAG]) {
        return Promise.reject(error);
    }
    config[BFF_SESSION_RETRY_FLAG] = true;
    try {
        await getBffAuthAdapter().refresh();
    } catch {
        prodConsole.warn('[BackendAPI] BFF session refresh failed');
        return Promise.reject(error);
    }
    return backendApi(config);
}

// The shared transport also accepts older error shapes. The NestJS exception
// filter's canonical envelope is { error: { code } }, so keep this portal-side
// compatibility interceptor until all generated/shared clients consume it.
backendApi.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        const stepUp = stepUpFromError(error);
        if (stepUp) {
            emitStepUpRequired({ code: stepUp.code, correlationId: stepUp.correlationId });
            return Promise.reject(error);
        }
        const expiry = supportElevationExpiryFromError(error);
        if (expiry) {
            emitSupportElevationExpired(expiry);
            return Promise.reject(error);
        }
        if (hasCanonicalMfaError(error)) redirectToMfa();
        if (isSubscriptionInactive(error)) redirectToSubscriptionRequired();
        if (BFF_MODE && isBffUnauthorized(error)) return replayAfterBffRefresh(error);
        return Promise.reject(error);
    },
);

/** BFF mode: same-origin NestJS liveness; no provider endpoint or key. */
async function checkBffBackendHealth(timeoutMs: number): Promise<boolean> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(`${BFF_SAME_ORIGIN_API_BASE}/health`, {
            method: 'GET',
            credentials: 'omit',
            cache: 'no-store',
            signal: controller.signal,
        });
        return response.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(timeout);
    }
}

/**
 * Checks backend health. Used by EnvironmentSetupBanner. BFF mode asks NestJS;
 * the transitional path keeps the provider Auth health probe.
 */
export async function checkBackendHealth(timeoutMs = 3000): Promise<boolean> {
    if (BFF_MODE) return checkBffBackendHealth(timeoutMs);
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
