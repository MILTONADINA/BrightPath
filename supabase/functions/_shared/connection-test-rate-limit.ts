// INV-SEC-041: every provider connection-test edge function spends a durable,
// per-caller, per-function rate-limit ticket before it probes a provider (the
// platform secrets or caller-supplied credentials). Fails closed: a counter
// outage answers 503, never "allowed".
import { connectionTestJson } from "./connection-test-responses.ts";
import {
  createSupabaseIdentifierLockStore,
  type IdentifierRateLimitStore,
  reserveRateLimitedAction,
} from "./identifier-rate-limit.ts";
import { serviceClient } from "./test-connection-auth.ts";

export const CONNECTION_TEST_LIMIT = 10;
export const CONNECTION_TEST_WINDOW_MS = 15 * 60 * 1000;

export interface ConnectionTestRateLimitDependencies {
  store: () => IdentifierRateLimitStore;
  reserveAction: typeof reserveRateLimitedAction;
}

const DEFAULT_DEPENDENCIES: ConnectionTestRateLimitDependencies = {
  store: () => createSupabaseIdentifierLockStore(serviceClient()),
  reserveAction: reserveRateLimitedAction,
};

/**
 * @returns null when the caller may proceed, otherwise the 429/503 response to
 *          return immediately.
 */
export async function connectionTestRateLimitResponse(
  req: Request,
  functionName: string,
  userId: string,
  dependencies: ConnectionTestRateLimitDependencies = DEFAULT_DEPENDENCIES,
): Promise<Response | null> {
  try {
    const slot = await dependencies.reserveAction({
      store: dependencies.store(),
      namespace: `connection-test:${functionName}`,
      identifier: userId,
      limit: CONNECTION_TEST_LIMIT,
      windowMs: CONNECTION_TEST_WINDOW_MS,
      count: () => Promise.resolve(0),
      reserve: () => Promise.resolve(true),
    });
    if (slot.allowed) return null;
    return connectionTestJson(req, 429, { error: "Too many requests" }, {
      "Retry-After": String(CONNECTION_TEST_WINDOW_MS / 1000),
    });
  } catch (error) {
    console.error("Connection-test rate limit unavailable:", error);
    return connectionTestJson(req, 503, { error: "Rate limit unavailable" });
  }
}

export type ConnectionTestRateLimiter = typeof connectionTestRateLimitResponse;
