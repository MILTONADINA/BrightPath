import { useNavigate } from "react-router-dom";
import { AcceptInvitationError as AcceptInvitationErrorView } from "./acceptInvitationViews";

interface AcceptInvitationErrorProps {
  /**
   * Ignored for the wording: feature 96 (FR-009, US-96.3) shows ONE generic
   * message for every invalid-link cause, so a caller-supplied reason such as
   * "expired" or "revoked" can never reach the screen. Kept for call-site
   * compatibility.
   */
  error?: string;
}

/** Router-bound wrapper around the single generic invalid-invitation view. */
export function AcceptInvitationError(_props: AcceptInvitationErrorProps) {
  const navigate = useNavigate();
  return (
    <AcceptInvitationErrorView
      onNavigate={(path: string) => { void navigate(path); /* void: router navigation does not reject unhandled */ }}
    />
  );
}
