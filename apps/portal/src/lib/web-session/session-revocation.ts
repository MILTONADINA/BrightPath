import { bffRequest, type FetchLike } from "./bff-session-http";
import type { BffRevocationOutcome } from "./bff-session-types";

/**
 * Sends the exact-session (`/logout`) or all-sessions (`/revoke-all`) revocation (feature 42 FR-018). One lost
 * response (no status) is resent once, reconciled to the same revocation by its `Idempotency-Key` + `intent_id`.
 * 2xx is revoked and 401 means the session is already gone (reconciled); `/revoke-all` absent from the release
 * profile (404/501) is `disabled`; anything else is `unconfirmed`.
 */
export async function sendRevocation(
  fetcher: FetchLike,
  path: "/logout" | "/revoke-all",
  intentId: string | undefined,
): Promise<BffRevocationOutcome> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await bffRequest(fetcher, {
      method: "POST",
      path,
      csrf: true,
      body: intentId ? { intent_id: intentId } : undefined,
      idempotencyKey: intentId,
    });
    if (result.status === 0) continue;
    if (path === "/revoke-all" && (result.status === 404 || result.status === 501)) return "disabled";
    return (result.status >= 200 && result.status < 300) || result.status === 401 ? "revoked" : "unconfirmed";
  }
  return "unconfirmed";
}
