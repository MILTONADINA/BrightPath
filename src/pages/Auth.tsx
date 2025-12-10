import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, GraduationCap } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";
import { CleanupTestUsers } from "@/components/admin/CleanupTestUsers";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";

function Auth() {
  const { user, hasRole, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  // Redirect if already logged in - simplified to avoid competing with OnboardingGuard
  useEffect(() => {
    if (!user || isLoading) return;

    try {
      // Owner role: redirect to owner console
      if (hasRole("owner")) {
        const s: unknown = location.state || {};
        const from = s?.from?.pathname || s?.from;
        if (from && typeof from === "string" && from.startsWith("/owner")) {
          navigate(from, { replace: true });
        } else {
          navigate("/owner/console", { replace: true });
        }
        return;
      }

      // Check if redirected from a protected route
      const s: unknown = location.state || {};
      const from = s?.from?.pathname || s?.from;
      if (from && typeof from === "string") {
        navigate(from, { replace: true });
        return;
      }

      // Default: redirect to dashboard (OnboardingGuard will handle onboarding redirects)
      if (hasRole("platform_admin")) {
        navigate("/platform", { replace: true });
      } else if (hasRole("school_admin")) {
        navigate("/school-admin/institutions", { replace: true });
      } else if (hasRole("parent")) {
        navigate("/parent-dashboard", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (error) {
      // Silently handle navigation errors to prevent console errors
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.error("[Auth] Navigation error:", error);
        })
        .catch(() =>
          console.error("[Auth] Logger import failed, navigation error:", error)
        );
    }
  }, [user, isLoading, hasRole, navigate, location.state]);

  // Handle login - supports both email and username
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Try username/email login first (supports both)
      const result = await loginWithUsernameOrEmail(email, password);

      if (!result.success) {
        // Defer toast to avoid render-phase update warning
        setTimeout(() => {
          toast({
            title: "Login failed",
            description: result.error || "Please check your credentials",
            variant: "destructive",
          });
        }, 0);
        return;
      }

      // Successful login: let the auth state effect handle role-based redirection

      // Defer toast to avoid render-phase update warning
      setTimeout(() => {
        toast({
          title: "Welcome back!",
          description: "Logged in successfully",
        });
      }, 0);
    } catch (error: unknown) {
      // Defer toast to avoid render-phase update warning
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

  // Password reset
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResettingPassword(true);

    try {
      if (!resetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail)) {
        // Defer toast to avoid render-phase update warning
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

      if (error) throw error;

      // Defer toast to avoid render-phase update warning
      setTimeout(() => {
        toast({
          title: "Reset Email Sent",
          description: "Check your email for a password reset link",
        });
      }, 0);

      setShowPasswordReset(false);
      setResetEmail("");
    } catch (error: unknown) {
      // Defer toast to avoid render-phase update warning
      setTimeout(() => {
        toast({
          title: "Error",
          description:
            (error instanceof Error ? error.message : String(error)) ||
            "Failed to send reset email",
          variant: "destructive",
        });
      }, 0);
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Show password reset form
  if (showPasswordReset) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 sm:p-5 md:p-6 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="space-y-3 sm:space-y-2.5 md:space-y-3 text-center px-6 sm:px-5 md:px-6 pt-8 sm:pt-7 md:pt-8">
            <div className="flex justify-center mb-4 sm:mb-3">
              <GraduationCap
                className="h-14 w-14 sm:h-12 sm:w-12 text-primary"
                aria-hidden="true"
              />
            </div>
            <h1 className="text-2xl sm:text-xl md:text-2xl font-bold">
              Reset Password
            </h1>
            <CardDescription className="text-base sm:text-sm md:text-base">
              Enter your email to receive a password reset link
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 sm:px-5 md:px-6 pb-8 sm:pb-7 md:pb-8">
            <form
              onSubmit={handlePasswordReset}
              className="space-y-5 sm:space-y-4"
            >
              <div className="space-y-2.5 sm:space-y-2">
                <Label htmlFor="reset-email" className="text-base sm:text-sm">
                  Email address
                </Label>
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="your.email@school.edu"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="text-base sm:text-sm touch-manipulation min-h-[48px] sm:min-h-[44px]"
                  required
                />
              </div>
              <div className="space-y-3 sm:space-y-2.5">
                <Button
                  type="submit"
                  className="w-full text-base sm:text-sm touch-manipulation min-h-[52px] sm:min-h-[44px]"
                  disabled={isResettingPassword}
                >
                  {isResettingPassword && (
                    <Loader2 className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                  )}
                  Send Reset Link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full text-base sm:text-sm touch-manipulation min-h-[52px] sm:min-h-[44px]"
                  onClick={() => setShowPasswordReset(false)}
                >
                  Back to Login
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6 sm:p-5 md:p-6 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <div className="absolute top-4 right-4">
        <CleanupTestUsers />
      </div>
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-3 sm:space-y-2.5 md:space-y-3 text-center px-6 sm:px-5 md:px-6 pt-8 sm:pt-7 md:pt-8">
          <div className="flex justify-center mb-4 sm:mb-3">
            <GraduationCap
              className="h-14 w-14 sm:h-12 sm:w-12 text-primary"
              aria-hidden="true"
            />
          </div>
          <h1 className="text-2xl sm:text-xl md:text-2xl font-bold">
            School Portal Login
          </h1>
          <CardDescription className="text-base sm:text-sm md:text-base">
            Sign in with your username or email address
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 sm:px-5 md:px-6 pb-8 sm:pb-7 md:pb-8">
          <form onSubmit={handleLogin} className="space-y-5 sm:space-y-4">
            <div className="space-y-2.5 sm:space-y-2">
              <Label htmlFor="email-login" className="text-base sm:text-sm">
                Email or Username
              </Label>
              <Input
                id="email-login"
                type="text"
                placeholder="your.email@school.edu or username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="text-base sm:text-sm touch-manipulation min-h-[48px] sm:min-h-[44px]"
                required
              />
              <p className="text-sm sm:text-xs text-muted-foreground">
                You can log in with your email address or username
              </p>
            </div>
            <div className="space-y-2.5 sm:space-y-2">
              <PasswordInput
                id="password"
                value={password}
                onChange={setPassword}
                placeholder=""
                required
                showStrength={false}
                label="Password"
              />
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                variant="link"
                className="p-0 h-auto text-sm sm:text-xs touch-manipulation min-h-[44px]"
                onClick={() => setShowPasswordReset(true)}
              >
                Forgot password?
              </Button>
            </div>
            <Button
              type="submit"
              className="w-full text-base sm:text-sm touch-manipulation min-h-[52px] sm:min-h-[44px]"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <Loader2 className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
              )}
              Sign in
            </Button>
          </form>

          <div className="mt-6 sm:mt-5 space-y-4 sm:space-y-3">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-sm sm:text-xs uppercase">
                <span className="bg-card px-3 sm:px-2 text-muted-foreground">
                  Or
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="default"
              className="w-full text-base sm:text-sm touch-manipulation min-h-[52px] sm:min-h-[44px]"
              onClick={() => {
                try {
                  navigate("/school-admin/signup");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[Auth] Navigation error:", error);
                    })
                    .catch(() =>
                      console.error(
                        "[Auth] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              <GraduationCap className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Sign up
            </Button>

            <Button
              type="button"
              variant="outline"
              className="w-full text-base sm:text-sm touch-manipulation min-h-[52px] sm:min-h-[44px]"
              onClick={() => {
                try {
                  navigate("/accept-invitation");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[Auth] Navigation error:", error);
                    })
                    .catch(() =>
                      console.error(
                        "[Auth] Logger import failed, navigation error:",
                        error
                      )
                    );
                }
              }}
            >
              Have an invitation? Activate your account
            </Button>
          </div>

          <div className="mt-5 sm:mt-4 text-center text-sm sm:text-xs text-muted-foreground space-y-1.5 sm:space-y-1">
            <p>
              Staff, students, and parents are added by school administrators.
            </p>
            <p>Contact your IT department if you need access.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default Auth;
