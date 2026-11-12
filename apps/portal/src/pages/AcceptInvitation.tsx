import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { newIntentId } from "@/lib/api/auth/web-session";
import { useAcceptInvitation, useInvitation } from "@/hooks/useSetup";
import { getRedeemableInvitationEmail } from "@/lib/invitations/invitationEmail";
import {
  AcceptInvitationError,
  AcceptInvitationLoading,
  InvitationCredentialForm,
  InvitationSummary,
} from "./acceptInvitationViews";
import {
  resolveInvitationViewState,
  resolveRedirectForRole,
} from "./acceptInvitationViews.helpers";
import {
  completeSetupAndAcceptInvitation,
  INVITATION_LINK_REFUSAL,
  InvitationFlowError,
  readSetupLinkFragment,
  signInAndAcceptInvitation,
  validatePasswordForm,
  type ValidationErrors,
} from "./acceptInvitationHelpers";

/**
 * US-05.3 / FR-003 / FR-011 / FR-002: invitation acceptance through NestJS only.
 *
 * - With a setup artifact in the URL fragment (`#purpose=setup&token=...`) the
 *   holder sets the initial password via POST /auth/setup/complete
 *   (completeLink), then the BFF opens the session (webSessionLogin), then the
 *   backend redeems the invitation.
 * - Without one, the holder sets the password from the emailed setup link
 *   (reset-password landing, purpose=setup) and signs in here; an existing
 *   account signs in with its password.
 *
 * The browser never calls provider Auth. Refusals are identity-opaque.
 */
export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  const { data: invitation, isLoading, error: loadError } = useInvitation(token);
  const { mutateAsync: acceptInvitation } = useAcceptInvitation();

  // The setup artifact is read once from the fragment and stripped from history.
  const [setupToken] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readSetupLinkFragment(window.location.hash),
  );
  // One intent per page visit: a lost response is retried with the same id.
  const [intentId] = useState(newIntentId);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(
        {},
        document.title,
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, []);

  const mode = setupToken ? "setup" : "sign_in";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const formErrors = validatePasswordForm(password, confirmPassword, mode === "setup");
    if (formErrors) {
      setErrors(formErrors);
      return;
    }
    setErrors({});
    const email = getRedeemableInvitationEmail(invitation?.email);
    if (!invitation || !token || !email) {
      setFormError(INVITATION_LINK_REFUSAL);
      return;
    }
    setSubmitting(true);
    try {
      const base = {
        email,
        password,
        invitationToken: token,
        accept: async (t: string) => {
          await acceptInvitation(t);
        },
      };
      if (setupToken) {
        await completeSetupAndAcceptInvitation({ ...base, setupToken, intentId });
      } else {
        await signInAndAcceptInvitation(base);
      }
      toast.success("Invitation accepted");
      void navigate(resolveRedirectForRole(invitation.role)); // void: navigate does not reject
    } catch (error: unknown) {
      setFormError(
        error instanceof InvitationFlowError ? error.message : INVITATION_LINK_REFUSAL,
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) return <AcceptInvitationLoading />;

  const viewState = resolveInvitationViewState(token, !!loadError, invitation);
  if (viewState) {
    return (
      <AcceptInvitationError
        error={viewState.message}
        title={viewState.setupUnavailable ? "Account setup unavailable" : undefined}
        showSignIn={!viewState.setupUnavailable}
        onNavigate={(path) => { void navigate(path); /* void: navigate does not reject */ }}
      />
    );
  }
  if (!invitation) return null;

  return (
    <InvitationSummary
      role={invitation.role}
      displayName={invitation.display_name}
      email={invitation.email ?? ""}
      username={invitation.username}
    >
      <InvitationCredentialForm
        mode={mode}
        password={password}
        confirmPassword={confirmPassword}
        errors={errors}
        formError={formError}
        submitting={submitting}
        onPassword={(value) => {
          setPassword(value);
          if (errors.password) setErrors({ ...errors, password: "" });
        }}
        onConfirmPassword={(value) => {
          setConfirmPassword(value);
          if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: "" });
        }}
        onSubmit={(e) => { void handleSubmit(e); }}
      />
    </InvitationSummary>
  );
}
