import { setupService } from "@/lib/api/setup";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { ceremonyFailureCopy } from "@/lib/auth/web-session/ceremony-copy";
import { getCeremonyService } from "@/lib/auth/web-session/ceremony-service";

/**
 * INV-SEC-030: redeeming an invitation in a web session. The server creates
 * the confirmed account for the INVITED mailbox and accepts the invitation in
 * one transition (the link is the proof of the mailbox); only then does the
 * browser sign in, through the ordinary cookie login. Nothing here creates a
 * browser provider session.
 */
export type WebInvitationOutcome =
  /** Accepted and signed in. */
  | { kind: "accepted" }
  /** Accepted, but the follow-up sign-in did not complete: the person signs in themselves. */
  | { kind: "accepted-sign-in"; message: string }
  /** The mailbox already has an account this invitation did not create. */
  | { kind: "existing-account"; message: string }
  | { kind: "failed"; message: string; linkSpent: boolean };

async function signIn(email: string, password: string): Promise<string | null> {
  const login = await loginWithUsernameOrEmail(email, password);
  return login.success ? null : (login.error ?? "Sign in failed.");
}

export async function acceptInvitationInWebSession(
  token: string,
  email: string,
  password: string,
): Promise<WebInvitationOutcome> {
  const result = await getCeremonyService().acceptInvitation(token, password);
  if (!result.ok) {
    const message = ceremonyFailureCopy(result.failure, "invitation");
    if (result.failure.kind === "account-exists") return { kind: "existing-account", message };
    return { kind: "failed", message, linkSpent: result.failure.kind === "link-invalid" };
  }
  const error = await signIn(email, password);
  return error
    ? { kind: "accepted-sign-in", message: "Your account is ready. Sign in with the password you just created." }
    : { kind: "accepted" };
}

/**
 * The invited mailbox already has an account: sign in with ITS password, then
 * accept through the ordinary authenticated route (which binds the invitation
 * to the signed-in identity). The invitation link is still unspent until then.
 */
export async function acceptInvitationWithExistingAccount(
  token: string,
  email: string,
  password: string,
): Promise<WebInvitationOutcome> {
  const error = await signIn(email, password);
  if (error) return { kind: "failed", message: error, linkSpent: false };
  try {
    await setupService.acceptInvitation(token);
    return { kind: "accepted" };
  } catch (acceptError: unknown) {
    const detail = acceptError instanceof Error ? acceptError.message : "";
    return {
      kind: "failed",
      message: `Failed to accept invitation${detail ? `: ${detail}` : "."}`,
      linkSpent: false,
    };
  }
}
