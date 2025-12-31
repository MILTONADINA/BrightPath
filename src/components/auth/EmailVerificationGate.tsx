import { useState, useEffect } from "react";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error-utils";
import { prodConsole } from "@/lib/production-logger";

export function EmailVerificationGate() {
  const { user } = useAuth();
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
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: user.email,
      });

      if (error) throw error;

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

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <MailIcon className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Verify Your Email</CardTitle>
          <CardDescription>
            We've sent a verification link to <strong>{user?.email}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-muted-foreground text-center space-y-2">
            <p>Please check your email and click the verification link to continue.</p>
            <p>After verifying, click the refresh button below.</p>
          </div>

          <div className="space-y-2">
            <Button
              onClick={handleRefresh}
              className="w-full"
              variant="default"
            >
              <RefreshIcon className="mr-2 h-4 w-4" />
              I've Verified - Refresh
            </Button>

            <Button
              onClick={handleResendEmail}
              className="w-full"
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
          </div>

          <div className="text-xs text-muted-foreground text-center">
            Check your spam folder if you don't see the email.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
