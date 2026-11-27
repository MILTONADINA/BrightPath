// Network double for tests that run the REAL `_shared/test-connection-auth.ts`
// (real supabase-js, real verifyUser / isPlatformAdmin) without a network.
//
// supabase-js resolves `globalThis.fetch` at request time, so replacing it
// answers Auth (`/auth/v1/user`), PostgREST (`/rest/v1/user_roles`) and any
// provider host the entrypoint calls. Every request is recorded so a test can
// assert what was NOT sent (no provider probe after a denial, no write).

export interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
}

export type FetchResponder = (
  request: RecordedRequest,
) => Response | Promise<Response>;

export interface InstalledFetchStub {
  requests: RecordedRequest[];
  restore(): void;
}

export function installFetchStub(
  responder: FetchResponder,
): InstalledFetchStub {
  const original = globalThis.fetch;
  const requests: RecordedRequest[] = [];
  globalThis.fetch = (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const request = input instanceof Request ? input : null;
    const recorded: RecordedRequest = {
      url: request ? request.url : String(input),
      method: (init?.method ?? request?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers ?? request?.headers),
    };
    requests.push(recorded);
    return Promise.resolve(responder(recorded));
  };
  return {
    requests,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** PostgREST `select(..., { count: "exact", head: true })` answer. */
export function countResponse(count: number): Response {
  return new Response(null, {
    status: 200,
    headers: { "content-range": `*/${count}` },
  });
}
