/**
 * Backend API Client
 *
 * Legacy mode (non-production dev/test only): Supabase JWT Bearer tokens, the
 * documented ADR-005 non-conformance. Web-session mode (INV-SEC-028; always in a
 * production build, otherwise VITE_ENABLE_BFF_WEB_SESSION exactly `true`): the same-origin `/api/v1` path, the HttpOnly session cookie
 * and the in-memory session-bound CSRF header; no Authorization header and no
 * provider token ever exist in the browser.
 */
import {
  createAuthenticatedApiClient,
  createWebSessionApiClient,
  type AuthenticatedApiClientEvents,
} from '@brightpath/shared/api';
import { toast } from 'sonner';
import { supabase } from '@/lib/auth/supabase-client';
import { isBffWebSessionMode, WEB_SESSION_API_BASE } from '@/lib/auth/web-session/mode';
import { getWebSessionStore } from '@/lib/auth/web-session/store';
import { isWebSessionRefusal, WebSessionRefusedError } from '@/lib/auth/web-session/refused';
import { getConfig } from '../config';
import { prodConsole } from '@/lib/production-logger';
import { isTelemetryPermitted } from '@/lib/telemetry/telemetry-gate';
import { isReleaseDiscoveryEnabled } from '@/lib/release/release-flag';
import {
    dispatchReleaseRefusal,
    isReleaseAuthorityRefusal,
    isReleaseDiscoveryRequest,
} from '@/lib/release/release-refusal';

const config = getConfig();
const webSessionMode = isBffWebSessionMode();

// Backend API URL - use Vite proxy path to avoid CORS issues during development
// In production, this should be configured via VITE_API_URL. Web-session mode
// is always same-origin: Vercel rewrites /api to the backend before the SPA.
const isProd = import.meta.env.PROD;
const baseURL = webSessionMode
  ? WEB_SESSION_API_BASE
  : isProd
    ? (import.meta.env.VITE_API_URL || '/api/v1')
    : '/api/v1'; // Versioned API via Vite proxy (Batch 6.4)

if (!baseURL && isProd) {
  prodConsole.warn('VITE_API_URL not set, defaulting to relative path /api');
}

// Fallback to relative path to allow proxying or same-origin in production if var is missing
const finalBaseURL = baseURL;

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

const events: AuthenticatedApiClientEvents = {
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
        // INV-AUTHZ-034: under profile-driven navigation a release refusal
        // is "not available in this release", not an incident, so it gets
        // neither the generic error toast nor an error-level log. It also
        // means our projection of the release may be stale: ask for a
        // refresh, except when the refused call is discovery itself.
        if (isReleaseDiscoveryEnabled() && isReleaseAuthorityRefusal(error)) {
            prodConsole.warn(
                `[BackendAPI] Refused by the active release: ${method?.toUpperCase()} ${url}`,
            );
            if (!isReleaseDiscoveryRequest(url)) dispatchReleaseRefusal();
            return;
        }
        prodConsole.error(
            `[BackendAPI] Server error: ${method?.toUpperCase()} ${url} → ${error.response?.status}`,
            error.response?.data,
        );
        // INV-SEC-032: only claim a notification when optional diagnostics
        // are actually permitted in this build.
        toast.error(
            isTelemetryPermitted('sentry')
                ? 'Something went wrong. Our team has been notified.'
                : 'Something went wrong. Please try again.',
        );
    },
    coldStartRetry: () => {
        prodConsole.warn('[BackendAPI] Server unreachable — retrying in 5s (cold start?)');
    },
    networkError: () => {
        toast.error('Connection lost. Check your internet and retry.');
    },
};

export const backendApi = webSessionMode
    ? createWebSessionApiClient({
        baseURL: finalBaseURL,
        timeout: config.api.timeout,
        getCsrfToken: () => getWebSessionStore().getCsrfToken(),
        reloadCsrfToken: () => getWebSessionStore().reloadCsrfToken(),
        refreshSession: () => getWebSessionStore().refresh(),
        events,
    })
    : createAuthenticatedApiClient({
        baseURL: finalBaseURL,
        timeout: config.api.timeout,
        getAccessToken: getSupabaseAccessToken,
        refreshAccessToken: refreshSupabaseAccessToken,
        events,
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
    // Impersonation rides the legacy Bearer path only; in web-session mode it
    // is an open ADR-005 ceremony and the header is never attached.
    const impersonationToken = webSessionMode || typeof sessionStorage === 'undefined'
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

// The shared transport also accepts older error shapes. The NestJS exception
// filter's canonical envelope is { error: { code } }, so keep this portal-side
// compatibility interceptor until all generated/shared clients consume it.
backendApi.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        if (hasCanonicalMfaError(error)) redirectToMfa();
        if (isSubscriptionInactive(error)) redirectToSubscriptionRequired();
        // INV-SEC-030: a ceremony the web session does not offer is one typed error.
        if (isWebSessionRefusal(error)) return Promise.reject(new WebSessionRefusedError());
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
