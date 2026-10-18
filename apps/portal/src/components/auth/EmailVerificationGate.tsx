import Box from "@mui/material/Box";
import { useState, useEffect } from "react";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useAuth } from "@/contexts/AuthContext";
import { resendVerificationEmail } from "@/lib/auth/authService";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error-utils";
import { prodConsole } from "@/lib/production-logger";

export function EmailVerificationGate() {
  const { user, signOut } = useAuth();
  // INV-SEC-030: no verification mail exists for a web session; the recovery
  // link (which proves the mailbox) verifies the address and sets a password.
  const webSession = isBffWebSessionMode();
  const [isResending, setIsResending] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleResendEmail = async () => {
    if (!user?.email || countdown > 0) return;

    setIsResending(true);
    try {
      await resendVerificationEmail(user.email);

      toast.success("Verification email sent! Please check your inbox.");
      setCountdown(60); // 60 second cooldown
    } catch (error: unknown) {
      prodConsole.error('Resend verification email failed:', error);
      toast.error(getErrorMessage(error) || "Failed to resend verification email");
    } finally {
      setIsResending(false);
    }
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  const handleSignOut = () => {
    void signOut().then(() => window.location.assign("/auth"));
  };

  return (
    <Box sx={{  minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 ,  bgcolor: 'background.default'  }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader sx={{ textAlign: 'center' }}>
          <Box sx={{ mx: 'auto', mb: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', height: 48, width: 48, borderRadius: '50%', bgcolor: 'primary.main', opacity: 0.1 }}>
            <MailIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
          </Box>
          <CardTitle>Verify Your Email</CardTitle>
          <CardDescription>
            {webSession ? (
              <>The email address <strong>{user?.email}</strong> has not been verified yet</>
            ) : (
              <>We've sent a verification link to <strong>{user?.email}</strong></>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{  display: 'flex', flexDirection: 'column', gap: 1 ,  fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center'  }}>
            {webSession ? (
              <p>Sign out, then choose Forgot password on the sign-in page. The link we email you verifies this address and lets you choose a password.</p>
            ) : (
              <>
                <p>Please check your email and click the verification link to continue.</p>
                <p>After verifying, click the refresh button below.</p>
              </>
            )}
          </Box>

          {webSession ? (
            <Button onClick={handleSignOut} sx={{ width: '100%' }} variant="default">
              Sign out
            </Button>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Button
                onClick={handleRefresh}
                sx={{ width: '100%' }}
                variant="default"
              >
                <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
                I've Verified - Refresh
              </Button>

              <Button
                onClick={() => { void handleResendEmail(); }}
                sx={{ width: '100%' }}
                variant="outline"
                disabled={isResending || countdown > 0}
              >
                {countdown > 0 ? (
                  `Resend in ${countdown}s`
                ) : isResending ? (
                  "Sending..."
                ) : (
                  "Resend Verification Email"
                )}
              </Button>
            </Box>
          )}

          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center' }}>
            Check your spam folder if you don't see the email.
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
