import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { useInvitation, useAcceptInvitation } from "@/hooks/useSetup";
import { Box } from "@mui/material";
import {
  AcceptInvitationLoading,
  AcceptInvitationError,
} from "./acceptInvitationViews";
import { resolveRedirectForRole } from "./acceptInvitationViews.helpers";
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
import { requiredLabel } from "@/lib/ux/ux-contracts";
import { describeFormError, UX_FORM_COPY } from "@/components/ux/ux-form-errors";

const INVITATION_FIELDS = ["password", "confirmPassword"] as const;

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
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  // Use hook for data fetching
  const { data: invitation, isLoading: loading, error: loadError } = useInvitation(token);
  const { mutateAsync: acceptInvitation } = useAcceptInvitation();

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
        // FR-009: never echo the provider message (it can reveal an existing account).
        setError(UX_FORM_COPY.invitationFailure);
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
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Invitation acceptance error");
        // FR-009/FR-011: keep the typed passwords; name any server-flagged field.
        const view = describeFormError(acceptError, INVITATION_FIELDS, { new_password: "password" });
        setValidationErrors(view.fieldErrors);
        setError(view.envelope ? view.summary : UX_FORM_COPY.invitationFailure);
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
      setError(UX_FORM_COPY.invitationFailure);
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
  const displayError =
    !token
      ? "Invalid invitation link"
      : loadError
        ? "Invitation not found or invalid"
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
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
            Complete Your Account Setup
          </CardTitle>
          <CardDescription>
            You've been invited to join as <strong>{invitation.role.replace('_', ' ')}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
            {([["Name", invitation.display_name], ["Email", invitation.email], ["Username", invitation.username]] as const).map(([k, v]) => (
              <div key={k}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{k}</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>{v}</Box>
              </div>
            ))}
          </Box>

          <Box component="form" onSubmit={(e) => { void handleAccept(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="password">
                {requiredLabel("Create Password", true)}
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationErrors.password) {
                    setValidationErrors({ ...validationErrors, password: "" });
                  }
                }}
                placeholder="Minimum 12 characters"
                required
                aria-invalid={!!validationErrors.password}
                aria-describedby={validationErrors.password ? "password-error" : undefined}
              />
              {validationErrors.password && (
                <Box component="p" id="password-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {validationErrors.password}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="confirmPassword">
                {requiredLabel("Confirm Password", true)}
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (validationErrors.confirmPassword) {
                    setValidationErrors({ ...validationErrors, confirmPassword: "" });
                  }
                }}
                placeholder="Re-enter your password"
                required
                aria-invalid={!!validationErrors.confirmPassword}
                aria-describedby={validationErrors.confirmPassword ? "confirmPassword-error" : undefined}
              />
              {validationErrors.confirmPassword && (
                <Box component="p" id="confirmPassword-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {validationErrors.confirmPassword}
                </Box>
              )}
            </Box>

            <Button
              type="submit"
              sx={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Creating Account...
                </>
              ) : (
                "Accept Invitation & Create Account"
              )}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
