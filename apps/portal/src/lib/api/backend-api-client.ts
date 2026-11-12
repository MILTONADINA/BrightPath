/**
 * Backend API Client
 *
 * FR-011 / ADR-005: cookie-mediated through the same-origin BFF. The browser
 * holds only the opaque HttpOnly session cookie; this client never reads a
 * provider token and never sends an Authorization header (cookie + Bearer is
 * rejected by the backend). Unsafe requests carry the session-bound CSRF value.
 */
import { createAuthenticatedApiClient } from '@brightpath/shared/api';
import { toast } from 'sonner';
import { getConfig } from '../config';
import { prodConsole } from '@/lib/production-logger';
// Feature 82 FR-007/FR-011: step-up and support-elevation-expiry signals.
import { emitStepUpRequired, emitSupportElevationExpired } from '@/lib/api/step-up-signal';
import { stepUpFromError, supportElevationExpiryFromError } from '@/lib/bff/bff-transport';
import { currentCsrfToken, webSessionRefresh } from './auth/web-session';
import { CSRF_HEADER, WEB_SESSION_BASE } from './auth/web-session-helpers';
import { isBffSessionMode } from '@/lib/web-session/session-mode';
import { MFA_CEREMONY_PATH } from '@/lib/web-session/mfa-requirement';

const config = getConfig();

// Same-origin only: the BFF cookie is host-bound to the portal origin, so a
// cross-origin VITE_API_URL would silently drop it (ADR-005 same-origin routing).
const finalBaseURL = WEB_SESSION_BASE;

/** No provider token ever reaches JS: the transport attaches no Bearer. */
async function noProviderToken(): Promise<null> {
    return null;
}

/** 401 retry path: rotate the BFF handle; still no token for JS. */
async function refreshWebSession(): Promise<null> {
    await webSessionRefresh();
    return null;
}

function redirectToMfa(): void {
    // MfaPolicyGuard allows the enrolment page itself, avoiding a loop.
    // Feature 42 FR-001: in BFF mode MFA runs only through the NestJS ceremony page.
    const target = isBffSessionMode() ? MFA_CEREMONY_PATH : '/security/mfa';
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
    getAccessToken: noProviderToken,
    refreshAccessToken: refreshWebSession,
    // Feature 25 FR-005: a captive-portal/proxy 200 HTML body is a typed
    // unavailable outcome, never data. Downloads use responseType 'blob'.
    expectJsonResponses: true,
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
backendApi.defaults.withCredentials = true;

backendApi.interceptors.request.use((requestConfig) => {
    const method = (requestConfig.method ?? 'get').toLowerCase();
    if (!NETWORK_RETRYABLE_READ_METHODS.has(method)) {
        requestConfig.__coldStartRetry = true;
        const csrf = currentCsrfToken();
        if (csrf) {
            if (typeof requestConfig.headers.set === 'function') {
                requestConfig.headers.set(CSRF_HEADER, csrf);
            } else {
                requestConfig.headers[CSRF_HEADER] = csrf;
            }
        }
    }
    // FR-011: never combine the session cookie with a Bearer header.
    if (typeof requestConfig.headers.delete === 'function') {
        requestConfig.headers.delete('Authorization');
    } else {
        delete requestConfig.headers.Authorization;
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
