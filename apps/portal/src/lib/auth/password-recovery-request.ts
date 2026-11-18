/**
 * Password-recovery request for the sign-in page.
 *
 * Feature 42 FR-001 / FR-002 / FR-014: in BFF mode recovery is the NestJS
 * ceremony `POST /api/v1/auth/web-session/recovery/start` (identity-opaque,
 * issue-limited): no provider call, no token, and the confirmation is the same
 * for every address. In the auth-unavailable mode it refuses without any
 * request (deny by default). The non-production legacy session mode uses the
 * same ceremony, so the portal never calls provider auth directly.
 */
import { getPortalSessionMode } from "@/lib/web-session/session-mode";
import { BFF_COPY } from "@/lib/web-session/bff-session-types";
import {
  ceremonyFailureCopy,
  isValidRecoveryEmail,
  startRecovery,
} from "@/lib/web-session/bff-ceremonies-client";

export type RecoveryRequestResult = { ok: true } | { ok: false; message: string };

const INVALID_EMAIL = "Please enter a valid email address";

/** True when the recovery form may be shown at all in this mode. */
export function isPasswordRecoveryAvailable(): boolean {
  return getPortalSessionMode() !== "unavailable";
}

async function requestBffRecovery(email: string): Promise<RecoveryRequestResult> {
  if (!isValidRecoveryEmail((email ?? "").trim())) return { ok: false, message: INVALID_EMAIL };
  const result = await startRecovery(email);
  if (result.ok) return { ok: true };
  if (result.failure === "rejected") return { ok: false, message: INVALID_EMAIL };
  return { ok: false, message: ceremonyFailureCopy(result.failure) };
}

export async function requestPasswordRecovery(email: string): Promise<RecoveryRequestResult> {
  // FR-002: no executable provider auth call in the portal. Every mode that may
  // show the form (bff and the non-production legacy session) uses the NestJS
  // recovery ceremony; the auth-unavailable mode refuses without a request.
  if (getPortalSessionMode() === "unavailable") {
    return { ok: false, message: BFF_COPY.recoveryUnavailable };
  }
  return requestBffRecovery(email);
}
