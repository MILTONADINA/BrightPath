/**
 * Backend API Client
 *
 * FR-011 / ADR-005: cookie-mediated through the same-origin BFF. The browser
 * holds only the opaque HttpOnly session cookie; this client never reads a
 * provider token and never sends an Authorization header (cookie + Bearer is
 * rejected by the backend). Unsafe requests carry the session-bound CSRF value.
 */
import type { InternalAxiosRequestConfig } from 'axios';
import { createAuthenticatedApiClient } from '@brightpath/shared/api';
import { toast } from 'sonner';
import { getConfig } from '../config';
import { prodConsole } from '@/lib/production-logger';
// Feature 82 FR-007/FR-011: step-up and support-elevation-expiry signals.
import { emitStepUpRequired, emitSupportElevationExpired } from '@/lib/api/step-up-signal';
import { stepUpFromError, supportElevationExpiryFromError } from '@/lib/bff/bff-transport';
import { currentCsrfToken, webSessionRefresh, webSessionStatus } from './auth/web-session';
import { WEB_SESSION_BASE } from './auth/web-session-helpers';
import { applyBffSessionCredentials, BffCrossOriginRequestError } from '@/lib/bff/bff-transport';
import { isBffSessionMode } from '@/lib/web-session/session-mode';
import { confirmSecondFactor, isSecondFactorRequired } from '@/lib/web-session/step-up-broker';
import { MFA_CEREMONY_PATH } from '@/lib/web-session/mfa-requirement';
import { isSentAsAnotherPrincipal } from '@/lib/auth/sent-as-principal';

const config = getConfig();

// Same-origin only: the BFF cookie is host-bound to the portal origin, so a
// cross-origin VITE_API_URL would silently drop it (ADR-005 same-origin routing).
const finalBaseURL = WEB_SESSION_BASE;

function redirectToMfa(): void {
    // MfaPolicyGuard allows the enrolment page itself, avoiding a loop.
    // Feature 42 FR-001: in BFF mode MFA runs only through the NestJS ceremony page.
    const target = isBffSessionMode() ? MFA_CEREMONY_PATH : '/security/mfa';
    if (typeof window !== 'undefined' && window.location.pathname !== target) {
        window.location.assign(target);
    }
}

/** Only the BFF step-up dialog can take over from the two-step sign-in page. */
function staysForSecondFactor(error: unknown): boolean {
    const config = (error as { config?: { ownSecondFactorStep?: boolean } } | null)?.config;
    return config?.ownSecondFactorStep === true && isBffSessionMode();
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

const WRITE_METHODS = new Set(['post', 'put', 'patch', 'delete']);

function isRefusedWrite(error: unknown): boolean {
    const config = (error as { config?: { method?: string } }).config;
    return WRITE_METHODS.has(config?.method?.toLowerCase() ?? '');
}

declare module 'axios' {
    interface AxiosRequestConfig {
        /** Set on the one resend after the second factor was given. */
        secondFactorResent?: boolean;
        /** The screen states a 5xx outcome itself (INV-VERIFY-191): no generic toast. */
        ownOutcomeNotice?: boolean;
        /** The screen asks for the second factor itself and sends again: no redirect. */
        ownSecondFactorStep?: boolean;
    }
}

export const backendApi = createAuthenticatedApiClient({
    baseURL: finalBaseURL,
    timeout: config.api.timeout,
    // ADR-005: cookie session only. A successful refresh is a boolean, never a
    // bearer, so a 401 on a safe read can replay without an Authorization header.
    cookieSession: {
        getCsrfToken: async () => {
            if (!currentCsrfToken()) {
                // Outage throws (fail closed: the business request is not sent).
                // A denied status returns null and leaves the CSRF header unset.
                await webSessionStatus();
            }
            return currentCsrfToken();
        },
        refreshSession: async () => {
            const principal = await webSessionRefresh();
            return principal !== null;
        },
        // A request sent as P is never replayed as Q (lib/auth/sent-as-principal.ts): the original 401 stands.
        mayReplay: (requestConfig) => !isSentAsAnotherPrincipal(requestConfig),
        // ADR-005: another tab may have rotated the shared cookie's handle; the
        // status read returns the proof bound to the handle now held.
        rederiveCsrfToken: async () => {
            await webSessionStatus();
            return currentCsrfToken();
        },
    },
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
        mfaRequired: (error) => {
            if (!staysForSecondFactor(error)) redirectToMfa();
        },
        serverError: (error) => {
            const { method, url, ownOutcomeNotice } = error.config || {};
            prodConsole.error(
                `[BackendAPI] Server error: ${method?.toUpperCase()} ${url} → ${error.response?.status}`,
                error.response?.data,
            );
            if (!ownOutcomeNotice) toast.error('Something went wrong. Our team has been notified.');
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

backendApi.interceptors.request.use(async (requestConfig) => {
    const method = (requestConfig.method ?? 'get').toLowerCase();
    if (!NETWORK_RETRYABLE_READ_METHODS.has(method)) {
        requestConfig.__coldStartRetry = true;
        if (!currentCsrfToken()) {
            // Outage must fail the business request. A denied status returns null.
            try {
                await webSessionStatus();
            } catch (error) {
                prodConsole.warn('[BackendAPI] Failed to get session:', error);
                throw error;
            }
        }
    }
    try {
        applyBffSessionCredentials(requestConfig, currentCsrfToken());
    } catch (error) {
        if (error instanceof BffCrossOriginRequestError) return Promise.reject(error);
        throw error;
    }
    return requestConfig;
});

export const PRESS_AGAIN_NOTICE = 'Confirmed. Please press the button again.';

/** Only a read, or a write the server deduplicates by its key, is sent twice by the program. */
function maySendAgain(config: InternalAxiosRequestConfig): boolean {
    const method = (config.method ?? 'get').toLowerCase();
    return method === 'get' || method === 'head' || Boolean(config.headers.get('Idempotency-Key'));
}

// The shared transport also accepts older error shapes. The NestJS exception
// filter's canonical envelope is { error: { code } }, so keep this portal-side
// compatibility interceptor until all generated/shared clients consume it.
backendApi.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        const config = (error as { config?: InternalAxiosRequestConfig } | null)?.config;
        // A screen owning its confirmation also owns cancellation and the retry limit.
        if (isSecondFactorRequired(error) && config?.ownSecondFactorStep) return Promise.reject(error);
        if (isSecondFactorRequired(error) && config && !config.secondFactorResent && !isSentAsAnotherPrincipal(config)) {
            return confirmSecondFactor().then((given) => {
                if (isSentAsAnotherPrincipal(config)) throw error;
                if (given && maySendAgain(config)) return backendApi.request({ ...config, secondFactorResent: true });
                if (given) toast.info(PRESS_AGAIN_NOTICE);
                throw error;
            });
        }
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
        if (hasCanonicalMfaError(error) && !staysForSecondFactor(error)) redirectToMfa();
        // A read-only school still reads (feature 36 J135): a refused write stays
        // on its screen with the reason; only a refused read leaves it.
        if (isSubscriptionInactive(error) && !isRefusedWrite(error)) {
            redirectToSubscriptionRequired();
        }
        return Promise.reject(error);
    },
);

/**
 * FR-005: same-origin NestJS health. No provider host, key or session cookie.
 */
export async function checkBackendHealth(timeoutMs = 3000): Promise<boolean> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(`${WEB_SESSION_BASE}/health`, {
            method: 'GET',
            signal: controller.signal,
            credentials: 'omit',
        });
        return response.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(timeout);
    }
}
