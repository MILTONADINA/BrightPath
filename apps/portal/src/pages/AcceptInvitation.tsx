import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useInvitation, useAcceptInvitation } from "@/hooks/useSetup";
import { useCeremonyInvitation } from "@/hooks/useCeremonyInvitation";
import { useCeremonyToken } from "@/hooks/useCeremonyToken";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { ceremonyFailureCopy } from "@/lib/auth/web-session/ceremony-copy";
import { AcceptInvitationForm } from "./AcceptInvitationForm";
import {
  AcceptInvitationLoading,
  AcceptInvitationError,
} from "./acceptInvitationViews";
import { resolveRedirectForRole } from "./acceptInvitationViews.helpers";
import {
  acceptInvitationInWebSession,
  acceptInvitationWithExistingAccount,
} from "./acceptInvitationCeremony";
import {
  validatePasswordForm,
  signUpInvitedUser,
  signInInvitedUser,
  type ValidationErrors,
} from "./acceptInvitationHelpers";
import {
  getRedeemableInvitationEmail,
  USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
} from "@/lib/invitations/invitationEmail";
import { APP_ROLES } from "@/lib/rbac-constants";

const DOMAIN_ONBOARDING_REQUIRED =
  "This role must be provisioned through its domain onboarding endpoint";

const REDEEMABLE_INVITATION_ROLES = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

/** Mirrors backend custom-invitation-role.policy normalization. */
function normalizeCustomInvitationRole(role: string): string | null {
  const normalized = role.toLowerCase().trim();
  const canonical =
    normalized === APP_ROLES.SCHOOL_OWNER ? APP_ROLES.OWNER : normalized;
  return REDEEMABLE_INVITATION_ROLES.has(canonical) ? canonical : null;
}

export default function AcceptInvitation() {
  const navigate = useNavigate();
  const webSession = isBffWebSessionMode();
  // The single-use token leaves the address bar as soon as it is read (INV-SEC-030).
  const { token, spent } = useCeremonyToken("invitation");

  // Use hook for data fetching: a web session previews through the ceremony
  // (token in a POST body), legacy mode keeps the existing lookup.
  const legacyPreview = useInvitation(webSession ? null : token);
  const ceremonyPreview = useCeremonyInvitation(webSession ? token : null);
  const invitation = webSession ? ceremonyPreview.data : legacyPreview.data;
  const loading = webSession ? ceremonyPreview.loading : legacyPreview.isLoading;
  const loadError: unknown = webSession ? ceremonyPreview.error : legacyPreview.error;
  const { mutateAsync: acceptInvitation } = useAcceptInvitation();
  const [existingAccount, setExistingAccount] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setValidationErrors({});

    const formErrors = validatePasswordForm(password, confirmPassword);
    if (formErrors) {
      setValidationErrors(formErrors);
      return;
    }

    if (!invitation) {
      setError("Invitation not found or invalid");
      return;
    }

    if (!normalizeCustomInvitationRole(invitation.role)) {
      setError(DOMAIN_ONBOARDING_REQUIRED);
      return;
    }

    const invitationEmail = getRedeemableInvitationEmail(invitation.email);
    if (!invitationEmail) {
      setError(USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE);
      return;
    }

    setSubmitting(true);

    if (webSession) {
      try {
        const outcome = existingAccount
          ? await acceptInvitationWithExistingAccount(token!, invitationEmail, password)
          : await acceptInvitationInWebSession(token!, invitationEmail, password);
        if (outcome.kind === "existing-account") {
          setExistingAccount(true);
          setError(outcome.message);
          setSubmitting(false);
          return;
        }
        if (outcome.kind === "failed") {
          if (outcome.linkSpent) spent();
          setError(outcome.message);
          setSubmitting(false);
          return;
        }
        spent();
        toast.success(existingAccount ? "Invitation accepted!" : "Account created successfully!");
        setTimeout(
          () => navigate(outcome.kind === "accepted" ? resolveRedirectForRole(invitation.role) : "/auth"),
          1000,
        );
      } catch {
        setError("Something went wrong. Please try again.");
        setSubmitting(false);
      }
      return;
    }

    try {
      // Step 1: Create the auth identity, or resume the matching authenticated
      // identity when an earlier backend acceptance attempt failed.
      const { userId, error: signUpError } = await signUpInvitedUser(
        {
          email: invitationEmail,
          display_name: invitation.display_name,
          username: invitation.username,
        },
        password
      );

      if (signUpError || !userId) {
        setError(signUpError || "Failed to create account");
        setSubmitting(false);
        return;
      }

      // Step 2: Use RPC function to securely accept invitation
      // This handles profile creation, role assignment, and invitation status update
      // all in a single atomic transaction
      try {
        // The URL token is the capability being redeemed. The public lookup
        // response deliberately does not echo that secret back to the client.
        await acceptInvitation(token!);
      } catch (acceptError: unknown) {
        const errObj = acceptError as { message: string };
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Invitation acceptance error:", errObj);
        setError(`Failed to accept invitation: ${errObj.message}`);
        setSubmitting(false);
        return;
      }

      toast.success("Account created successfully!");

      // Step 3: Sign in the user
      await signInInvitedUser(invitationEmail, password);

      // Redirect based on invitation role
      const redirectPath = resolveRedirectForRole(invitation.role);
      setTimeout(() => {
        void navigate(redirectPath); // void: router navigation does not reject unhandled
      }, 1000);
    } catch (err: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Unexpected error during invitation acceptance:", err);
      const errObj = err as { message?: string };
      setError(errObj.message || "Failed to accept invitation");
      setSubmitting(false);
    }
  };

  if (loading) {
    return <AcceptInvitationLoading />;
  }

  const invitationExpired =
    !!invitation && new Date(invitation.expires_at) < new Date();
  const invitationEmailUnavailable =
    !!invitation &&
    !invitationExpired &&
    !getRedeemableInvitationEmail(invitation.email);
  const invitationRoleUnsupported =
    !!invitation &&
    !invitationExpired &&
    !normalizeCustomInvitationRole(invitation.role);
  const loadMessage =
    webSession && ceremonyPreview.error
      ? ceremonyFailureCopy(ceremonyPreview.error, "invitation")
      : "Invitation not found or invalid";
  const displayError =
    !token
      ? "Invalid invitation link"
      : loadError
        ? loadMessage
        : invitationExpired
          ? "This invitation has expired"
          : invitationRoleUnsupported
            ? DOMAIN_ONBOARDING_REQUIRED
            : invitationEmailUnavailable
              ? USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE
            : null;
  const isExpired = displayError === "This invitation has expired";
  const accountSetupUnavailable =
    displayError === USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE ||
    displayError === DOMAIN_ONBOARDING_REQUIRED;

  if (displayError) {
    return (
      <AcceptInvitationError
        error={displayError}
        isExpired={isExpired}
        onNavigate={(path: string) => { void navigate(path); /* void: router navigation does not reject unhandled */ }}
        title={accountSetupUnavailable ? "Account Setup Unavailable" : undefined}
        showSignIn={!accountSetupUnavailable}
      />
    );
  }

  if (!invitation) return null;

  return (
    <AcceptInvitationForm
      invitation={invitation}
      error={error}
      password={password}
      confirmPassword={confirmPassword}
      validationErrors={validationErrors}
      submitting={submitting}
      existingAccount={existingAccount}
      onPasswordChange={setPassword}
      onConfirmPasswordChange={setConfirmPassword}
      onValidationErrorsChange={setValidationErrors}
      onSubmit={(e) => { void handleAccept(e); }}
    />
  );
}
