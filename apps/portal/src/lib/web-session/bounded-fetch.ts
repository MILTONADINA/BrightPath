import { getConfig } from "@/lib/config";
import type { FetchLike } from "./bff-session-http";

const BOUNDED = new WeakSet<FetchLike>();

/** A BFF session request that got no answer within its bound (feature 42 FR-012: treated as a lost response). */
export class BffSessionTimeoutError extends Error {
  constructor() {
    super("BFF session request timed out");
    this.name = "BffSessionTimeoutError";
  }
}

/**
 * Bounds every BFF session request (login, status, refresh, logout, revoke-all, and through `webSessionResponse` and
 * the core wire the recovery, setup, invitation, MFA and elevation ceremonies) by the API timeout the business
 * transport uses (`getConfig().api.timeout`, backend-api-client.ts). A hung request is aborted and rejects like a lost
 * response (the bound runs until the BODY has been read, not only until the headers arrive), so callers see status 0:
 * a sign-in ends `offline` instead of holding open the terminal 401 handler that
 * waits for it (`webSessionSignInSettled`), and a revocation that arrived meanwhile is purged. The bound is read per
 * request, so a configuration update applies to the next one. Bounding an already bounded fetch returns it unchanged,
 * so the chokepoints that each bound their fetch (the session client, the core wire, `webSessionResponse`) never
 * stack two timers on one request.
 */
/** Reads the whole body, then returns an equivalent response whose body is already in memory. */
async function completeResponse(response: Response): Promise<Response> {
  // A real `fetch` answer always has `arrayBuffer`. An injected fetch may answer with a minimal response-like that
  // exposes only `status` and `json()`: it has no network stream that could stall, so it is passed through.
  if (typeof response.arrayBuffer !== "function") return response;
  const bytes = await response.arrayBuffer();
  // A null-body status (204, 205, 304) may not be given a body, even an empty one.
  const body = bytes.byteLength > 0 ? bytes : null;
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

export function boundedFetch(fetcher: FetchLike, timeoutMs: () => number = () => getConfig().api.timeout): FetchLike {
  if (BOUNDED.has(fetcher)) return fetcher;
  const bounded: FetchLike = (input, init) => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expired = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new BffSessionTimeoutError());
      }, timeoutMs());
    });
    // The bound covers the BODY too: a server or proxy that sends the headers and then stalls mid-body would otherwise
    // leave the caller's `response.json()` pending for ever with the timer already cleared. The body is read here,
    // under the same deadline and the same abort signal, and handed on as a complete response.
    const answered = fetcher(input, { ...init, signal: controller.signal }).then(completeResponse);
    return Promise.race([answered, expired]).finally(() => clearTimeout(timer));
  };
  BOUNDED.add(bounded);
  return bounded;
}
