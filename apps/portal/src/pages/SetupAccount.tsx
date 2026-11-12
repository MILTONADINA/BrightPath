/**
 * Feature 42 FR-001 / FR-014: first-password setup from an invitation link,
 * through the NestJS ceremony `POST /auth/web-session/setup/complete`.
 *
 * BFF mode only: the token is read from the emailed link fragment, the
 * 12-character minimum policy applies, and an expired or used link answers
 * "Ask your administrator for a new invitation". No provider call and no
 * session is created; the user signs in afterwards. Every other mode shows the
 * explicit unavailable state (deny by default; there is no legacy setup page).
 */
import { useNavigate } from "react-router-dom";
import { LinkCompletionForm } from "@/components/web-session/LinkCompletionForm";
import { getPortalSessionMode } from "@/lib/web-session/session-mode";
import { SessionNoticePage } from "@/lib/web-session/SessionNotice";

export default function SetupAccount() {
  const navigate = useNavigate();
  const toSignIn = () => { void navigate("/auth", { replace: true }); };
  if (getPortalSessionMode() !== "bff") {
    return <SessionNoticePage kind="recoveryUnavailable" actionLabel="Back to sign in" onAction={toSignIn} />;
  }
  return <LinkCompletionForm kind="setup" onSignIn={toSignIn} />;
}
