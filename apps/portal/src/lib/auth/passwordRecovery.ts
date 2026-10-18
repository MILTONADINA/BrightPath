import { supabase } from "@/lib/auth/supabase-client";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { ceremonyFailureCopy } from "@/lib/auth/web-session/ceremony-copy";
import { getCeremonyService } from "@/lib/auth/web-session/ceremony-service";

export type RecoveryRequestOutcome =
  | { ok: true; notice: string }
  | { ok: false; message: string };

/**
 * One entry point for "email me a password reset link" (INV-SEC-030). In
 * web-session mode the backend issues a single-use, time-bounded link and
 * sends it through the one transactional-mail operation; the answer never
 * depends on whether an account exists, so the notice says "if". Legacy mode
 * keeps the provider's own recovery email.
 */
export async function requestPasswordRecovery(email: string): Promise<RecoveryRequestOutcome> {
  if (isBffWebSessionMode()) {
    const result = await getCeremonyService().requestRecovery(email);
    return result.ok
      ? { ok: true, notice: "If an account exists for this email, a password reset link is on its way." }
      : { ok: false, message: ceremonyFailureCopy(result.failure, "request") };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (!error) return { ok: true, notice: "Check your email for a password reset link" };
  return {
    ok: false,
    message: /email/i.test(error.message) ? "Please enter a valid email address" : error.message,
  };
}
