import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
import { getPortalSessionMode } from "@/lib/web-session/session-mode";
import { LinkCompletionForm } from "@/components/web-session/LinkCompletionForm";
import { SessionNoticePage } from "@/lib/web-session/SessionNotice";
import { supabase } from "@/lib/auth/supabase-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/useToast";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { createPasswordSchema } from "@/lib/passwordPolicy";
import Box from "@mui/material/Box";

const resetPasswordSchema = createPasswordSchema({
  minLength: 12,
  preventCommonPasswords: false,
  preventUserInfo: false,
});

function LegacyResetPassword() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isValidSession, setIsValidSession] = useState(false);

  useEffect(() => {
    let recoveryAuthorized = false;
    let rejectionTimer: ReturnType<typeof setTimeout> | undefined;
    const rejectOrdinarySession = () => {
      rejectionTimer = setTimeout(() => {
        if (recoveryAuthorized) return;
        toast({
          title: "Invalid Reset Link",
          description: "A verified password-recovery link is required",
          variant: "destructive"
        });
        void navigate("/auth"); // void: navigate does not reject
      }, 0);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        recoveryAuthorized = true;
        if (rejectionTimer) clearTimeout(rejectionTimer);
        window.history.replaceState({}, document.title, window.location.pathname);
        setIsValidSession(true);
      } else if (event === "INITIAL_SESSION" || event === "SIGNED_OUT") {
        rejectOrdinarySession();
      }
    });
    return () => {
      if (rejectionTimer) clearTimeout(rejectionTimer);
      subscription.unsubscribe();
    };
  }, [navigate, toast]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!isValidSession) throw new Error("Password recovery is not authorized");
      // Validate passwords match
      if (newPassword !== confirmPassword) {
        toast({
          title: "Passwords Don't Match",
          description: "Please ensure both password fields are identical",
          variant: "destructive"
        });
        return;
      }

      const passwordResult = resetPasswordSchema.safeParse(newPassword);
      if (!passwordResult.success) {
        toast({
          title: "Password Requirements Not Met",
          description: passwordResult.error.issues.map((issue) => `✗ ${issue.message}`).join('\n'),
          variant: "destructive"
        });
        return;
      }

      // Update password
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      toast({
        title: "Password Reset Successful",
        description: "You can now sign in with your new password"
      });

      void navigate("/auth"); // void: navigate does not reject
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to reset password",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isValidSession) {
    return null;
  }

  return (
    <Box sx={{ p: { sm: 2 }, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 }, textAlign: 'center' }}>
          <Box sx={{ width: { xs: '64px', sm: 48 }, height: { xs: '64px', sm: 48 }, mb: { xs: 1.5, sm: 1 }, mx: 'auto', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light' }}>
            <SchoolIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
          </Box>
          <CardTitle sx={{ fontSize: { sm: '1.5rem' } }}>Reset Your Password</CardTitle>
          <CardDescription sx={{ fontSize: { sm: '1rem' } }}>
            Enter your new password below
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Box component="form" onSubmit={(e) => { void handleResetPassword(e); }} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
              <PasswordInput
                id="new-password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={setNewPassword}
                required
                showStrength={true}
                label="New Password"
              />
              <Box sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, display: 'flex', flexDirection: 'column', gap: { xs: 1, sm: 0.5 }, color: 'text.secondary' }}>
                <Box component="p" sx={{ fontWeight: 500 }}>Password must contain:</Box>
                <Box component="ul" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.25 }, ml: 2, listStyleType: 'disc' }}>
                  <li>At least 12 characters</li>
                  <li>One uppercase letter (A-Z)</li>
                  <li>One lowercase letter (a-z)</li>
                  <li>One number (0-9)</li>
                  <li>One special character (!@#$%^&amp;*)</li>
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
              <Label htmlFor="confirm-password" sx={{ fontSize: { sm: '0.875rem' } }}>Confirm Password</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
                sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}
              />
              {confirmPassword && newPassword !== confirmPassword && (
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>
                  Passwords do not match
                </Box>
              )}
            </Box>

            <Button type="submit" sx={{ width: '100%', minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }} disabled={isLoading}>
              {isLoading && <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />}
              Reset Password
            </Button>

            <Box sx={{ textAlign: 'center' }}>
              <Button
                type="button"
                variant="link"
                sx={{ fontSize: { sm: '0.875rem' } }}
                onClick={() => { void navigate("/auth"); }}
              >
                Back to login
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

/**
 * Feature 42 FR-001 / FR-002 / FR-014: in BFF mode recovery completion is the
 * NestJS ceremony `POST /auth/web-session/recovery/complete` (token from the
 * emailed link fragment, 12-character minimum policy, no provider call, no
 * session). The auth-unavailable mode shows the recovery-unavailable state
 * (deny by default). The non-production legacy branch is unchanged.
 */
export default function ResetPassword() {
  const navigate = useNavigate();
  const mode = getPortalSessionMode();
  const toSignIn = () => { void navigate("/auth", { replace: true }); };
  if (mode === "bff") return <LinkCompletionForm kind="recovery" onSignIn={toSignIn} />;
  if (mode !== "legacy") {
    return (
      <SessionNoticePage
        kind="recoveryUnavailable"
        actionLabel="Back to sign in"
        onAction={toSignIn}
      />
    );
  }
  return <LegacyResetPassword />;
}
