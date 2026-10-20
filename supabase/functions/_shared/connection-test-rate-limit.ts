// INV-SEC-041: every provider connection-test edge function spends a durable,
// per-caller, per-function rate-limit ticket before it probes a provider (the
// platform secrets or caller-supplied credentials). Fails closed: a counter
// outage answers 503, never "allowed".
import { corsHeaders } from "./cors.ts";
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
  const headers = {
    ...corsHeaders(req.headers.get("origin")),
    "Content-Type": "application/json",
  };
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
    return new Response(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: {
        ...headers,
        "Retry-After": String(CONNECTION_TEST_WINDOW_MS / 1000),
      },
    });
  } catch (error) {
    console.error("Connection-test rate limit unavailable:", error);
    return new Response(
      JSON.stringify({ error: "Rate limit unavailable" }),
      { status: 503, headers },
    );
  }
}

export type ConnectionTestRateLimiter = typeof connectionTestRateLimitResponse;
