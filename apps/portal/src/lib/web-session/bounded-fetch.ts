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
 * response, so callers see status 0: a sign-in ends `offline` instead of holding open the terminal 401 handler that
 * waits for it (`webSessionSignInSettled`), and a revocation that arrived meanwhile is purged. The bound is read per
 * request, so a configuration update applies to the next one. Bounding an already bounded fetch returns it unchanged,
 * so the chokepoints that each bound their fetch (the session client, the core wire, `webSessionResponse`) never
 * stack two timers on one request.
 */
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
    return Promise.race([fetcher(input, { ...init, signal: controller.signal }), expired]).finally(() => clearTimeout(timer));
  };
  BOUNDED.add(bounded);
  return bounded;
}
