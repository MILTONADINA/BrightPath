/** SEC-127: MFA uses the shared API transport and its generated BFF vocabulary. */
import { API_OPERATIONS, createAuthenticatedApiClient } from '@brightpath/shared/api';
import type { WebSessionRequest } from './web-session-helpers';

const operations = [
  API_OPERATIONS.BffMfaChallengeController_factors,
  API_OPERATIONS.BffMfaChallengeController_challenge,
  API_OPERATIONS.WebSessionMfaCeremonyController_enroll,
  API_OPERATIONS.WebSessionMfaCeremonyController_verify,
  API_OPERATIONS.WebSessionMfaCeremonyController_replace,
];

export function isBffMfaRequest(req: WebSessionRequest): boolean {
  return operations.some((operation) =>
    operation.method === req.method && operation.path === `/api/v1${req.path}`,
  );
}

/** Keep the bounded, no-redirect fetch adapter and the ceremony's no-replay contract. */
export async function bffMfaResponse(
  req: WebSessionRequest,
  fetcher: (input: string, init: RequestInit) => Promise<Response>,
  headers: Record<string, string>,
): Promise<{ status: number; body: unknown; headers: Headers }> {
  const client = createAuthenticatedApiClient({
    baseURL: '/api/v1',
    timeout: 0, // The supplied bounded fetch owns the timeout and abort signal.
    cookieSession: {
      getCsrfToken: () => Promise.resolve(req.csrf),
      refreshSession: () => Promise.resolve(false),
    },
  });
  const response = await client.request<unknown>({
    method: req.method,
    url: req.path,
    headers,
    data: req.body,
    // Refusals stay data for the ceremony's code-first classifier, never retries.
    validateStatus: () => true,
    adapter: async (config) => {
      const raw = await fetcher(`/api/v1${req.path}`, {
        method: req.method,
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
        mode: 'same-origin',
        headers: Object.fromEntries(
          Object.entries(config.headers.toJSON())
            .filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
        ),
        body: typeof config.data === 'string' ? config.data : undefined,
      });
      let data: unknown = null;
      try { data = await raw.json(); } catch { data = null; }
      return { data, status: raw.status, statusText: raw.statusText,
        headers: Object.fromEntries(raw.headers.entries()), config };
    },
  });
  const responseHeaders = new Headers();
  for (const [name, value] of Object.entries(response.headers)) {
    if (typeof value === 'string') responseHeaders.set(name, value);
  }
  return { status: response.status, body: response.data, headers: responseHeaders };
}
