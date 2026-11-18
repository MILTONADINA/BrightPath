/**
 * Feature 36 FR-023 (BP-TENANT-RESTRICT-001): portal-side restriction signal.
 *
 * The backend LifecycleBoundaryGuard denies a dependent operation of a
 * restricted tenant with the canonical envelope
 * `{ error: { code: "TENANT.RESTRICTED", details: { boundary: "restriction" } } }`.
 * Clients discriminate by `code`, never by HTTP status (403 is shared with
 * many other denials). This module records that a restriction answer was
 * seen so one banner can explain it; it is presentation only and grants or
 * removes no authority (the backend stays authoritative).
 */

export const TENANT_RESTRICTED_CODE = 'TENANT.RESTRICTED';

/** Tenant status values that mean the tenant is under a restriction boundary. */
const RESTRICTED_STATUSES = new Set(['restricted', 'suspended']);

type Listener = () => void;

let restricted = false;
const listeners = new Set<Listener>();

export function isTenantRestrictedSignalled(): boolean {
  return restricted;
}

export function subscribeTenantRestriction(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function markTenantRestricted(): void {
  if (restricted) return;
  restricted = true;
  listeners.forEach((listener) => listener());
}

/** Test seam and sign-out reset; a page reload also clears the signal. */
export function resetTenantRestrictionSignal(): void {
  if (!restricted) return;
  restricted = false;
  listeners.forEach((listener) => listener());
}

/** True only for the canonical TENANT.RESTRICTED envelope code. */
export function isTenantRestrictedError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return false;
  const envelope = (data as { error?: unknown }).error;
  return (
    typeof envelope === 'object' &&
    envelope !== null &&
    (envelope as { code?: unknown }).code === TENANT_RESTRICTED_CODE
  );
}

export function isRestrictedTenantStatus(status: string | null | undefined): boolean {
  return typeof status === 'string' && RESTRICTED_STATUSES.has(status.trim().toLowerCase());
}

/**
 * Minimal shape of an axios-like client's response interceptor registry.
 * Method shorthand keeps the parameter check bivariant so the real axios
 * instance (generic over its response type) is assignable.
 */
export interface ResponseInterceptorHost {
  interceptors: {
    response: {
      use(
        onFulfilled: (response: never) => unknown,
        onRejected: (error: unknown) => unknown,
      ): number;
      eject(id: number): void;
    };
  };
}

/**
 * Observe (never swallow) TENANT.RESTRICTED answers on the given client.
 * Returns an uninstall function. The rejection is always re-thrown so the
 * calling screen still shows its own typed error state.
 */
export function installTenantRestrictionObserver(client: ResponseInterceptorHost): () => void {
  const id = client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (isTenantRestrictedError(error)) markTenantRestricted();
      return Promise.reject(error);
    },
  );
  return () => client.interceptors.response.eject(id);
}
