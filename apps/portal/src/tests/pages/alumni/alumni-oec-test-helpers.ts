// Shared fixtures for the feature-48 row tests (US-48.1, FR-005, FR-006,
// US-48.3, FR-014). Errors mimic the axios shape with the canonical
// `{ error: { code } }` envelope from http-exception.filter.ts.

export function domainError(status: number, code: string | null, headers: Record<string, string> = {}) {
  return Object.assign(new Error(code ?? `HTTP ${status}`), {
    response: { status, headers, data: code ? { success: false, data: null, error: { code } } : {} },
  });
}

/** A transport failure with no response: the outcome is unknown. */
export function networkError() {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

export function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
}

export const ORG_ID = '11111111-1111-4111-8111-111111111111';
