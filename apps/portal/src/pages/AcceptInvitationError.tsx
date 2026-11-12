import { useNavigate } from "react-router-dom";
import { AcceptInvitationError as AcceptInvitationErrorView } from "./acceptInvitationViews";

interface AcceptInvitationErrorProps {
  error: string;
}

/** Route-level wrapper over the shared MUI error view (same copy and actions). */
export function AcceptInvitationError({ error }: AcceptInvitationErrorProps) {
  const navigate = useNavigate();
  const isExpired = error === "This invitation has expired";

  return (
    <AcceptInvitationErrorView
      error={error}
      isExpired={isExpired}
      onNavigate={(path: string) => {
        void navigate(path); // void: router navigation does not reject unhandled
      }}
    />
  );
}
