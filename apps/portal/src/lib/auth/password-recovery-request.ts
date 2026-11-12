/**
 * Password-recovery request for the sign-in page.
 *
 * Feature 42 FR-002: recovery is a NestJS ceremony (`/auth/recovery/start`,
 * identity-opaque, issue-limited). That route does not exist yet, so outside
 * the non-production legacy mode this refuses without any provider call and
 * the page shows the "ask your administrator" copy (deny by default). The
 * legacy branch keeps the transitional provider request.
 */
import { supabase } from "@/lib/auth/supabase-client";
import { isProviderAuthForbidden } from "@/lib/web-session/session-mode";
import { BFF_COPY } from "@/lib/web-session/bff-session-types";

export type RecoveryRequestResult = { ok: true } | { ok: false; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** True when the recovery form may be shown at all in this mode. */
export function isPasswordRecoveryAvailable(): boolean {
  return !isProviderAuthForbidden();
}

export async function requestPasswordRecovery(email: string): Promise<RecoveryRequestResult> {
  if (isProviderAuthForbidden()) return { ok: false, message: BFF_COPY.recoveryUnavailable };
  if (!email || !EMAIL.test(email)) {
    return { ok: false, message: "Please enter a valid email address" };
  }
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      return {
        ok: false,
        message: /email/i.test(error.message)
          ? "Please enter a valid email address"
          : "Failed to send reset email. Please try again.",
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Failed to send reset email. Please try again." };
  }
}
