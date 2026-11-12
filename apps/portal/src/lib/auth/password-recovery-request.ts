/**
 * Password-recovery request for the sign-in page.
 *
 * Feature 42 FR-001 / FR-002 / FR-014: in BFF mode recovery is the NestJS
 * ceremony `POST /api/v1/auth/web-session/recovery/start` (identity-opaque,
 * issue-limited): no provider call, no token, and the confirmation is the same
 * for every address. In the auth-unavailable mode it refuses without any
 * request (deny by default). The non-production legacy branch keeps the
 * transitional provider request unchanged.
 */
import { supabase } from "@/lib/auth/supabase-client";
import { getPortalSessionMode } from "@/lib/web-session/session-mode";
import { BFF_COPY } from "@/lib/web-session/bff-session-types";
import {
  ceremonyFailureCopy,
  isValidRecoveryEmail,
  startRecovery,
} from "@/lib/web-session/bff-ceremonies-client";

export type RecoveryRequestResult = { ok: true } | { ok: false; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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
  const mode = getPortalSessionMode();
  if (mode === "bff") return requestBffRecovery(email);
  if (mode !== "legacy") return { ok: false, message: BFF_COPY.recoveryUnavailable };
  if (!email || !EMAIL.test(email)) {
    return { ok: false, message: INVALID_EMAIL };
  }
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      return {
        ok: false,
        message: /email/i.test(error.message)
          ? INVALID_EMAIL
          : "Failed to send reset email. Please try again.",
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Failed to send reset email. Please try again." };
  }
}
