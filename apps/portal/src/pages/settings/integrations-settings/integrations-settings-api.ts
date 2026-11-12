import { backendApi } from '@/lib/api/backendApi';
import type { DelegatedOAuthProvider, IntegrationProjection } from './integration-status';

/**
 * Feature 73 portal integrations settings — backend calls only.
 *
 * Every call goes through the authenticated backend client. The portal never
 * builds a provider authorization URL, never sees a provider token and never
 * calls a provider API (FR-003, FR-005, INV-SEC-023); it only follows the
 * redirect the backend issues for a ceremony the backend owns.
 */

export const INTEGRATIONS_QUERY_KEY = ['settings-integrations'] as const;

/** Codes the view discriminates on (by `code`, never by HTTP status alone). */
const RELEASE_DISABLED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);
const PROVIDER_NOT_ADMITTED = 'PROVIDER.OPERATION.NOT_ADMITTED';

export type IntegrationsLoadFailure = 'denied' | 'unavailable' | 'error';

function errorShape(error: unknown): { status?: number; code?: string } {
  if (typeof error !== 'object' || error === null) return {};
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  const data = response?.data as { error?: { code?: unknown }; code?: unknown } | undefined;
  const raw = data?.error?.code ?? data?.code;
  return { status: response?.status, code: typeof raw === 'string' ? raw : undefined };
}

/**
 * Classify a load failure. A release-disabled operation is undiscoverable
 * (FR-006): it renders as the empty state, not as an error that names it.
 */
export function classifyLoadFailure(error: unknown): IntegrationsLoadFailure {
  const { status, code } = errorShape(error);
  if (code && RELEASE_DISABLED_CODES.has(code)) return 'unavailable';
  if (code === PROVIDER_NOT_ADMITTED) return 'unavailable';
  if (status === 401 || status === 403) return 'denied';
  return 'error';
}

/** Error raised so react-query keeps the classification with the failure. */
export class IntegrationsLoadError extends Error {
  constructor(readonly failure: IntegrationsLoadFailure) {
    super(`integrations load failed: ${failure}`);
    this.name = 'IntegrationsLoadError';
  }
}

/** One list request per view (UX: low bandwidth); the backend caps it at 100 rows. */
export async function fetchIntegrations(): Promise<IntegrationProjection[]> {
  try {
    const { data } = await backendApi.get<IntegrationProjection[] | null>('/integrations');
    return Array.isArray(data) ? data.slice(0, 100) : [];
  } catch (error: unknown) {
    const failure = classifyLoadFailure(error);
    if (failure === 'unavailable') return [];
    throw new IntegrationsLoadError(failure);
  }
}

/**
 * Ask the backend to create the single-use start record. The response carries
 * only the provider redirect; the browser-binding cookie is HttpOnly.
 */
export async function startDelegatedConnection(
  provider: DelegatedOAuthProvider,
  accountRef: string,
): Promise<string> {
  const { data } = await backendApi.post<{ redirect_url: string; expires_at: string }>(
    `/integrations/oauth/${provider}/start`,
    { account_ref: accountRef.trim() },
  );
  const url = typeof data?.redirect_url === 'string' ? data.redirect_url : '';
  // Only an absolute https redirect issued by the backend is followed.
  if (!/^https:\/\//i.test(url)) throw new Error('invalid redirect');
  return url;
}

/** Follow the backend-issued redirect (wrapped so tests can observe it). */
export function followBackendRedirect(url: string): void {
  window.location.assign(url);
}

/**
 * Disconnect: tokens deleted and dependent decisions invalidated server-side.
 * The idempotency key is fixed per confirmation intent so a retry after an
 * indeterminate failure cannot duplicate the effect.
 */
export async function disconnectDelegatedConnection(
  provider: DelegatedOAuthProvider,
  idempotencyKey: string,
): Promise<{ disconnected: boolean; decisions_invalidated: number }> {
  const { data } = await backendApi.post<{ disconnected: boolean; decisions_invalidated: number }>(
    `/integrations/oauth/${provider}/disconnect`,
    {},
    { headers: { 'Idempotency-Key': idempotencyKey } },
  );
  return data;
}
