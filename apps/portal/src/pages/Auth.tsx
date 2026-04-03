import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { useToast } from "@/hooks/useToast";
import { useNavigate } from "react-router-dom";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { SocialLoginButtons } from "@/components/auth/SocialLoginButtons";
import { supabase } from "@/integrations/supabase/client";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { prodConsole } from "@/lib/production-logger";
import { useAuthRedirect } from "@/hooks/useAuthRedirect";
import Box from "@mui/material/Box";

function Auth() {
  const { user, showRedirectMessage } = useAuthRedirect();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const result = await loginWithUsernameOrEmail(email, password);
      if (!result.success) {
        setTimeout(() => {
          toast({
            title: "Login failed",
            description: result.error || "Please check your credentials",
            variant: "destructive",
          });
        }, 0);
        return;
      }
      setTimeout(() => {
        toast({ title: "Welcome back!", description: "Logged in successfully" });
      }, 0);
    } catch (error: unknown) {
      setTimeout(() => {
        toast({
          title: "Error",
          description:
            (error instanceof Error ? error.message : String(error)) ||
            "An unexpected error occurred",
          variant: "destructive",
        });
      }, 0);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResettingPassword(true);

    try {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!resetEmail || !emailRegex.test(resetEmail)) {
        setTimeout(() => {
          toast({
            title: "Invalid Email",
            description: "Please enter a valid email address",
            variant: "destructive",
          });
        }, 0);
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        if (error.message.includes("email") || error.message.includes("Email")) {
          throw new Error("Please enter a valid email address");
        }
        throw error;
      }

      setTimeout(() => {
        toast({
          title: "Reset Email Sent",
          description: "Check your email for a password reset link",
        });
      }, 0);
      setShowPasswordReset(false);
      setResetEmail("");
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to send reset email. Please try again.";
      setTimeout(() => {
        toast({ title: "Error", description: errorMessage, variant: "destructive" });
      }, 0);
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Show password reset form
  if (showPasswordReset) {
    return (
      <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 3 }}>
        <Card sx={{ width: '100%', maxWidth: 'md', boxShadow: 3 }}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, textAlign: 'center', px: 3, pt: 4 }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <SchoolIcon sx={{ height: 48, width: 48, color: 'primary.main' }} aria-hidden="true" />
            </Box>
            <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Reset Password</Box>
            <CardDescription sx={{ fontSize: '1rem' }}>
              Enter your email to receive a password reset link
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ px: 3, pb: 4 }}>
            <Box component="form" onSubmit={handlePasswordReset} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Label htmlFor="reset-email" sx={{ fontSize: '0.875rem' }}>Email address</Label>
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="your.email@school.edu"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  sx={{ fontSize: '0.875rem', minHeight: '44px' }}
                  required
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Button type="submit" sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }} disabled={isResettingPassword}>
                  {isResettingPassword && (
                    <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  )}
                  Send Reset Link
                </Button>
                <Button type="button" variant="outline" sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }} onClick={() => setShowPasswordReset(false)}>
                  Back to Login
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  // Show redirect message for already logged in users
  if (showRedirectMessage) {
    return (
      <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 3 }}>
        <Card sx={{ width: '100%', maxWidth: 'md', boxShadow: 3 }}>
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <CircularProgress sx={{ height: 48, width: 48, animation: 'spin 1s linear infinite', color: 'primary.main', mx: 'auto', mb: 2 }} />
            <Box component="h2" sx={{ fontSize: '1.25rem', fontWeight: 600, mb: 1 }}>Already Logged In</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Redirecting you to your dashboard...</Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 3 }}>
      <Card sx={{ width: '100%', maxWidth: 'md', boxShadow: 3 }}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, textAlign: 'center', px: 3, pt: 4 }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <SchoolIcon sx={{ height: 48, width: 48, color: 'primary.main' }} aria-hidden="true" />
          </Box>
          <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>School Portal Login</Box>
          <CardDescription sx={{ fontSize: '1rem' }}>
            Sign in with your username or email address
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ px: 3, pb: 4 }}>
          <SocialLoginButtons user={user} />

          <Box component="form" onSubmit={handleLogin} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Label htmlFor="email-login" sx={{ fontSize: '0.875rem' }}>Email or Username</Label>
              <Input
                id="email-login"
                type="text"
                placeholder="your.email@school.edu or username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                sx={{ fontSize: '0.875rem', minHeight: '44px' }}
                required
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                You can log in with your email address or username
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <PasswordInput
                id="password"
                value={password}
                onChange={setPassword}
                placeholder=""
                required
                showStrength={false}
                label="Password"
              />
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="button"
                variant="link"
                sx={{ p: 0, height: 'auto', fontSize: '0.75rem', minHeight: '44px' }}
                onClick={() => setShowPasswordReset(true)}
              >
                Forgot password?
              </Button>
            </Box>
            <Button type="submit" sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }} disabled={isSubmitting}>
              {isSubmitting && (
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              )}
              Sign in
            </Button>
          </Box>

          <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
                <Box component="span" sx={{ width: '100%', borderTop: 1, borderColor: 'divider' }} />
              </Box>
              <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.875rem', textTransform: 'uppercase' }}>
                <Box component="span" sx={{ bgcolor: 'background.paper', px: 1, color: 'text.secondary' }}>Or</Box>
              </Box>
            </Box>

            <Button
              type="button"
              variant="default"
              sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
              onClick={() => {
                try {
                  navigate("/school-admin/signup");
                } catch (error) {
                  prodConsole.error("[Auth] Navigation error:", error);
                  setTimeout(() => {
                    toast({ title: "Navigation Error", description: "Unable to navigate. Please refresh the page.", variant: "destructive" });
                  }, 0);
                }
              }}
            >
              <SchoolIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Sign up
            </Button>

            <Button
              type="button"
              variant="outline"
              sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
              onClick={() => {
                try {
                  navigate("/accept-invitation");
                } catch (error) {
                  prodConsole.error("[Auth] Navigation error:", error);
                  setTimeout(() => {
                    toast({ title: "Navigation Error", description: "Unable to navigate. Please refresh the page.", variant: "destructive" });
                  }, 0);
                }
              }}
            >
              Have an invitation? Activate your account
            </Button>
          </Box>

          <Box sx={{ mt: 2.5, textAlign: 'center', fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <p>Staff, students, and parents are added by school administrators.</p>
            <p>Contact your IT department if you need access.</p>
          </Box>

          <Box sx={{ mt: 2, textAlign: 'center' }}>
            <Button
              type="button"
              variant="link"
              sx={{ fontSize: '0.75rem', color: 'text.disabled', p: 0, height: 'auto', minHeight: '36px', '&:hover': { color: 'text.secondary' } }}
              onClick={() => navigate("/resume-signup")}
            >
              Started signing up? Resume your registration
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

export default Auth;
