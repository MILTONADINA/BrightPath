import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

  useEffect(() => {
    if (!token) {
      setError("Invalid invitation link");
    } else if (loadError) {
      setError("Invitation not found or invalid");
    } else if (invitation) {
      // Check expiration
      if (new Date(invitation.expires_at) < new Date()) {
        setError("This invitation has expired");
      }
    }
  }, [token, loadError, invitation]);

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationErrors({});

    const formErrors = validatePasswordForm(password, confirmPassword);
    if (formErrors) {
      setValidationErrors(formErrors);
      return;
    }

    setSubmitting(true);

    try {
      // Step 1: Sign up the user
      const { userId, error: signUpError } = await signUpInvitedUser(
        {
          email: invitation!.email!,
          display_name: invitation!.display_name,
          username: invitation!.username,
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
        await acceptInvitation({
          token: invitation!.invitation_token,
          userId,
        });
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
      await signInInvitedUser(invitation!.email!, password);

      // Redirect based on invitation role
      const redirectPath = resolveRedirectForRole(invitation!.role);
      setTimeout(() => {
        navigate(redirectPath);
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

  const isExpired = error === "This invitation has expired";

  if (error) {
    return <AcceptInvitationError error={error} isExpired={isExpired} onNavigate={navigate} />;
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
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Name</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{invitation.display_name}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Email</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{invitation.email}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Username</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{invitation.username}</Box>
            </div>
          </Box>

          <Box component="form" onSubmit={handleAccept} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="password">
                Create Password <Box component="span" sx={{ color: 'error.main' }}>*</Box>
              </Label>
              <Input
                id="password"
                type="password"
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
                Confirm Password <Box component="span" sx={{ color: 'error.main' }}>*</Box>
              </Label>
              <Input
                id="confirmPassword"
                type="password"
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
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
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
