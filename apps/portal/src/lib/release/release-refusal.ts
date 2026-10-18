/**
 * INV-AUTHZ-034 — recognising and signalling a release-authority refusal.
 *
 * The server refuses a call its release profile does not enable with HTTP 503
 * and the code `RELEASE_AUTHORITY_UNAVAILABLE`. The global exception filter
 * wraps that as `{ error: { code } }`; a response that bypassed the filter
 * carries `{ code }` or `{ data: { code } }`. All three shapes are accepted,
 * and the status must be 503 as well: a body claiming the code on any other
 * status is not a release refusal.
 *
 * This module is pure (no API client import) so the transport layer can use it
 * without an import cycle.
 */
export const RELEASE_AUTHORITY_REFUSAL_CODE = 'RELEASE_AUTHORITY_UNAVAILABLE';

/** Path of the discovery call, which must never signal its own refusal. */
export const RELEASE_DISCOVERY_PATH = '/release/discovery';

export const RELEASE_REFUSAL_EVENT = 'brightpath:release-refusal';

interface RefusalShape {
  response?: {
    status?: unknown;
    data?: {
      code?: unknown;
      data?: { code?: unknown } | null;
      error?: { code?: unknown } | string | null;
    } | null;
  };
}

export function isReleaseAuthorityRefusal(error: unknown): boolean {
  const response = (error as RefusalShape | null)?.response;
  if (!response || response.status !== 503) return false;
  const body = response.data;
  if (!body || typeof body !== 'object') return false;
  const nested = body.error && typeof body.error === 'object' ? body.error.code : undefined;
  return (
    nested === RELEASE_AUTHORITY_REFUSAL_CODE ||
    body.code === RELEASE_AUTHORITY_REFUSAL_CODE ||
    body.data?.code === RELEASE_AUTHORITY_REFUSAL_CODE
  );
}

export function isReleaseDiscoveryRequest(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  return url.split('?')[0].replace(/\/+$/, '').endsWith(RELEASE_DISCOVERY_PATH);
}

/** Tell the navigation projection that a call was refused by the release. */
export function dispatchReleaseRefusal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(RELEASE_REFUSAL_EVENT));
}

export function subscribeToReleaseRefusal(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener(RELEASE_REFUSAL_EVENT, listener);
  return () => window.removeEventListener(RELEASE_REFUSAL_EVENT, listener);
}
