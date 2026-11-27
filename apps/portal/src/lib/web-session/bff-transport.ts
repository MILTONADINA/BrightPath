/**
 * Feature 42 FR-007 / AC BP-BLUEPRINT-0381-R01-AC-001: hooks the business
 * transport (`backendApi`) uses in BFF mode. The integrator wires these into
 * `apps/portal/src/lib/api/backend-api-client.ts` (see the stage wiring.md):
 *
 * - no `getAccessToken`: the browser sends no Bearer token at all;
 * - `withCredentials` same-origin `/api/v1`, plus `x-bp-csrf` on unsafe methods;
 * - on 401, one shared single-flight BFF refresh, then at most one retry.
 */
import { getBffSessionClient, type BffSessionClient } from "./bff-session-client";
import { csrfHeadersFor } from "./csrf-proof";

export interface BffTransportHooks {
  /** Extra headers for a request; never contains Authorization. */
  headersFor(method: string | undefined): Record<string, string>;
  /** True only when a refresh rotated the session and a retry may run. */
  recoverFromUnauthorized(): Promise<boolean>;
}

export function createBffTransportHooks(client: BffSessionClient = getBffSessionClient()): BffTransportHooks {
  return {
    headersFor: (method) => csrfHeadersFor(method),
    recoverFromUnauthorized: async () => (await client.refresh()) === "refreshed",
  };
}

/** Strip any Authorization header a legacy interceptor may have added. */
export function stripBearer(headers: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (name.toLowerCase() !== "authorization") next[name] = value;
  }
  return next;
}
