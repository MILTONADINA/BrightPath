import { parseSessionStatus, unavailableReasonFor, type BffHttpResult } from "./bff-session-http";
import type { BffSessionState } from "./bff-session-types";

/**
 * Reading a lost CSRF proof back through status before a logout (after a reload). Either the proof, or the
 * outcome when none can be had: a 401 means no session is left to revoke; the registered ADR-007 release 503
 * means no logout can be sent at all (the next sign-in replaces the cookie); anything else is unconfirmed.
 */
export type LogoutProbe =
  | { proof: string }
  | { outcome: "revoked" | "release-unavailable" | "unconfirmed" };

export function readLogoutProbe(probe: BffHttpResult): LogoutProbe {
  const parsed = probe.status === 200 ? parseSessionStatus(probe.body) : null;
  if (parsed) return { proof: parsed.csrfToken };
  if (probe.status === 401) return { outcome: "revoked" };
  return { outcome: probe.releaseRefused === true ? "release-unavailable" : "unconfirmed" };
}

/**
 * A status read that could not be answered: the registered ADR-007 release 503 is not-enabled, not an outage;
 * a 429 that outlasted the bounded retries is busy (INV-SEC-197), never a lost session.
 */
export function statusUnavailableState(result: BffHttpResult): BffSessionState | null {
  if (result.releaseRefused === true) return { kind: "operations_not_enabled" };
  if (result.status === 429) return { kind: "unavailable", reason: "busy" };
  const reason = unavailableReasonFor(result.status);
  return reason ? { kind: "unavailable", reason } : null;
}
