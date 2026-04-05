import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { useSearchParams, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useInvitation, useAcceptInvitation } from "@/hooks/useSetup";
import { Box } from "@mui/material";
import { setupSchema } from "./acceptInvitationSchema";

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
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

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

    // Validate
    try {
      setupSchema.parse({ password, confirmPassword });
    } catch (err) {
      if (err instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        err.issues.forEach((error) => {
          if (error.path[0]) {
            errors[error.path[0].toString()] = error.message;
          }
        });
        setValidationErrors(errors);
        return;
      }
    }

    setSubmitting(true);

    try {
      // Step 1: Sign up the user
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: invitation!.email!,
        password: password,
        options: {
          data: {
            full_name: invitation!.display_name,
            username: invitation!.username,
          },
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (signUpError) {
        if (signUpError.message.includes("already registered")) {
          setError("This email is already registered. Please sign in instead.");
        } else {
          setError(signUpError.message);
        }
        setSubmitting(false);
        return;
      }

      if (!authData.user) {
        setError("Failed to create account");
        setSubmitting(false);
        return;
      }

      // Step 2: Use RPC function to securely accept invitation
      // This handles profile creation, role assignment, and invitation status update
      // all in a single atomic transaction
      try {
        await acceptInvitation({
          token: invitation!.invitation_token,
          userId: authData.user.id,
        });
      } catch (acceptError: unknown) {
        const error = acceptError as { message: string };
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Invitation acceptance error:", error);
        setError(`Failed to accept invitation: ${error.message}`);
        setSubmitting(false);
        return;
      }

      toast.success("Account created successfully!");

      // Step 3: Sign in the user
      await supabase.auth.signInWithPassword({
        email: invitation!.email!,
        password: password,
      });

      // Redirect based on invitation role
      const role = invitation!.role?.toLowerCase();
      let redirectPath = "/dashboard";
      if (role === "admin" || role === "school_admin" || role === "owner") {
        redirectPath = "/admin/dashboard";
      } else if (role === "teacher") {
        redirectPath = "/teacher/home";
      } else if (role === "student") {
        redirectPath = "/student/home";
      } else if (role === "parent") {
        redirectPath = "/parent/home";
      }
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
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Card sx={{ width: '100%', maxWidth: 'md' }}>
          <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
          </CardContent>
        </Card>
      </Box>
    );
  }

  const isExpired = error === "This invitation has expired";

  if (error) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
        <Card sx={{ width: '100%', maxWidth: 'md' }}>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <ErrorIcon sx={{ height: 20, width: 20 }} />
              {isExpired ? "Invitation Expired" : "Invalid Invitation"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>

            {isExpired && (
              <Box sx={{ mt: 3, p: 2.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <Box component="h3" sx={{ fontWeight: 600, fontSize: '0.9375rem', mb: 1 }}>
                  Need a new invitation?
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2, lineHeight: 1.6 }}>
                  Contact your school administrator to request a new invitation link.
                  They can resend it from the staff management section of the admin portal.
                </Box>
                <Button
                  variant="outline"
                  sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
                  onClick={() => navigate("/contact")}
                >
                  Contact Support
                </Button>
              </Box>
            )}

            <Button
              sx={{ width: '100%', mt: 2, minHeight: '44px' }}
              onClick={() => navigate("/auth")}
            >
              Go to sign in
            </Button>
          </CardContent>
        </Card>
      </Box>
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
