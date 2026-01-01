import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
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
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { useNavigate, useLocation } from "react-router-dom";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";
import { CleanupTestUsers } from "@/components/admin/CleanupTestUsers";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { prodConsole } from "@/lib/production-logger";

function Auth() {
  prodConsole.error("!!! [Auth] COMPONENT RENDER !!!");
  console.error("!!! [Auth] COMPONENT RENDER (console) !!!");
  const { user, hasRole, isLoading, roles, profile } = useAuth();
  prodConsole.error(`!!! [Auth] Hook State: User=${!!user}, Loading=${isLoading} !!!`);
  console.error(`!!! [Auth] Hook State: User=${!!user}, Loading=${isLoading} !!!`);
  
  // Redirect if already logged in - simplified to avoid competing with OnboardingGuard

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
  // MAJOR-001 FIX: Add loading state for social logins
  const [socialLoginLoading, setSocialLoginLoading] = useState<string | null>(null);

  // MAJOR-003 FIX: Add state for "already logged in" visual feedback
  const [showRedirectMessage, setShowRedirectMessage] = useState(false);

  // Redirect if already logged in - simplified to avoid competing with OnboardingGuard
  useEffect(() => {
    // DEBUG: Log effect start with all relevant state
    console.error(`[Auth useEffect] Triggered. isLoading=${isLoading}, user=${!!user}, roles=${JSON.stringify(roles)}`);
    
    if (isLoading || !user) {
      if (isLoading) prodConsole.log('[Auth] Loading state...');
      return;
    }

    // FIX: Wait for roles to load for users who have completed onboarding
    // This prevents the race condition where we redirect to /setup-required
    // before roles have been fetched from the database
    const isOnboardingComplete = profile && 'onboarding_complete' in profile && profile.onboarding_complete === true;
    const hasNoRolesYet = !roles || roles.length === 0;
    
    if (isOnboardingComplete && hasNoRolesYet) {
      prodConsole.log('[Auth] User has completed onboarding but roles not loaded yet. Waiting...');
      // Don't redirect yet - roles are still loading
      return;
    }

    try {
      // NOTE: We no longer block on empty roles array for NEW onboarding users.
      // Onboarding users legitimately have no roles assigned.
      // The role-based navigation will fall through to the default case (setup-required).
      // The previous logic that waited for roles caused infinite loops for test users.

      // MAJOR-003 FIX: Show redirect message when user is already logged in
      setShowRedirectMessage(true);

      // DEBUG: Trace redirect decision safely
      prodConsole.log('[Auth] Redirect logic running:', {
        hasRoles: roles?.length > 0,
        rolesCount: roles?.length,
        isOnboardingComplete: profile && 'onboarding_complete' in profile && profile.onboarding_complete,
        profileTenantId: profile && 'tenant_id' in profile && profile.tenant_id,
      });

      // MINOR-002 FIX: Extract state parsing to avoid duplication
      const getRedirectPath = () => {
        const s: unknown = location.state || {};
        return typeof s === "object" && s !== null && "from" in s
          ? (s as { from: { pathname: string } }).from.pathname
          : null;
      };

      // PLATFORM ADMIN
      if (hasRole && hasRole("platform_admin")) {
        navigate("/platform/dashboard", { replace: true });
        return;
      }

      // 1. Check if user requires onboarding (Admin/School Owner/Standard Owner)
      const requiresOnboarding =
        (hasRole && (hasRole("school_admin") ||
        hasRole("admin") ||
        hasRole("school_owner") ||
        hasRole("owner")));

      // Safely check profile state
      const isComplete = profile ? ('onboarding_complete' in profile && profile.onboarding_complete === true) : false;

      if (requiresOnboarding && !isComplete) {
        prodConsole.log('[Auth] Redirecting to setup-required');
        navigate("/setup-required", { replace: true });
        return;
      }

      // Check if user is an owner (needs slightly diverse logic)
      if (hasRole && (hasRole("school_owner") || hasRole("owner"))) {
        // Owners without schools go to setup
        // But we rely on the above check mainly. 
        // If they are complete, they go to /owner/dashboard
        navigate("/owner/dashboard", { replace: true });
        return;
      }

      // Handle "from" redirect but ensure we don't redirect back to login
      const from = getRedirectPath();
      if (from && !from.includes("/auth") && !from.includes("/login")) {
        navigate(from, { replace: true });
        return;
      }

      // 2. Role-based redirects
      // DEBUG: Log actual roles and hasRole checks for debugging E2E failures
      console.error('[Auth] DEBUG: roles=', JSON.stringify(roles));
      console.error('[Auth] DEBUG: hasRole("admin")=', hasRole && hasRole('admin'));
      console.error('[Auth] DEBUG: hasRole("school_admin")=', hasRole && hasRole('school_admin'));
      
      if (hasRole && hasRole("school_admin")) {
        navigate("/school-admin/dashboard", { replace: true });
      } else if (hasRole && hasRole("admin")) {
        navigate("/admin/dashboard", { replace: true });
      } else if (hasRole && hasRole("principal")) {
        navigate("/principal/dashboard", { replace: true });
      } else if (hasRole && (hasRole("finance_officer") || hasRole("finance"))) {
        navigate("/finance/dashboard", { replace: true });
      } else if (hasRole && hasRole("teacher")) {
        navigate("/teacher/home", { replace: true });
      } else if (hasRole && hasRole("exam_officer")) {
        navigate("/teacher/home", { replace: true });  // Exam officers use teacher dashboard
      } else if (hasRole && (hasRole("head_of_department") || hasRole("hod"))) {
        navigate("/teacher/home", { replace: true });  // HODs use teacher dashboard
      } else if (hasRole && hasRole("student")) {
        navigate("/student/home", { replace: true });
      } else if (hasRole && hasRole("parent")) {
        navigate("/parent/home", { replace: true });
      } else {
        // No roles assigned - redirect to setup required page
        prodConsole.log('[Auth] No roles matched, defaulting to setup-required');
        navigate("/setup-required", { replace: true });
      }
    } catch (error) {
      // MAJOR-004 FIX: Show toast for navigation errors
      prodConsole.error("[Auth] Navigation/Redirect error:", error);

      // Show user-friendly error
      setTimeout(() => {
        toast({
          title: "Navigation Error",
          description: "Unable to navigate. Please refresh the page.",
          variant: "destructive",
        });
      }, 0);
    }
  }, [user, isLoading, roles, hasRole, navigate, location.state, toast, profile]);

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

  const handleSocialSignup = async (
    provider: "google" | "azure" | "facebook" | "twitter"
  ) => {
    // MINOR-005 FIX: Check if user is already logged in before OAuth
    if (user) {
      toast({
        title: "Already Logged In",
        description: "You'll be signed out before continuing with OAuth login.",
        variant: "default",
      });
      // Auto-logout to prevent session conflicts
      await supabase.auth.signOut();
      // Small delay to ensure logout completes
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    // MAJOR-001 FIX: Set loading state for this provider
    setSocialLoginLoading(provider);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;
    } catch (error) {
      // Clear loading state on error
      setSocialLoginLoading(null);
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to initiate social login",
        variant: "destructive",
      });
    }
    // Note: On success, user is redirected by OAuth, so no need to clear loading
  };

  // Password reset
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResettingPassword(true);

    try {
      // MAJOR-002 FIX: Improved email validation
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

      // MAJOR-002 FIX: Better error handling for Supabase response
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        // Handle specific Supabase errors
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
        toast({
          title: "Error",
          description: errorMessage,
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
      <div className="flex min-h-screen items-center justify-center p-6 sm:p-5 md:p-6 bg-linear-to-br from-primary/5 via-background to-secondary/5">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="space-y-3 sm:space-y-2.5 md:space-y-3 text-center px-6 sm:px-5 md:px-6 pt-8 sm:pt-7 md:pt-8">
            <div className="flex justify-center mb-4 sm:mb-3">
              <SchoolIcon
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
                    <CircularProgress className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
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

  // MAJOR-003 FIX: Show loading message for already logged in users
  if (showRedirectMessage) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 sm:p-5 md:p-6 bg-linear-to-br from-primary/5 via-background to-secondary/5">
        <Card className="w-full max-w-md shadow-lg">
          <CardContent className="p-8 text-center">
            <CircularProgress className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Already Logged In</h2>
            <p className="text-muted-foreground">Redirecting you to your dashboard...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6 sm:p-5 md:p-6 bg-linear-to-br from-primary/5 via-background to-secondary/5">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-3 sm:space-y-2.5 md:space-y-3 text-center px-6 sm:px-5 md:px-6 pt-8 sm:pt-7 md:pt-8">
          <div className="flex justify-center mb-4 sm:mb-3">
            <SchoolIcon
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
          <div className="space-y-3 sm:space-y-4 mb-4">
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("google")}
                className="w-full h-11 sm:h-12 text-sm sm:text-base touch-manipulation"
                disabled={socialLoginLoading !== null}
                aria-label="Sign in with Google"
              >
                {socialLoginLoading === "google" ? (
                  <CircularProgress className="mr-1 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
                ) : (
                  <FcGoogle className="mr-1 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5" />
                )}
                <span className="hidden sm:inline">Google</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("azure")}
                className="w-full h-11 sm:h-12 text-sm sm:text-base touch-manipulation"
                disabled={socialLoginLoading !== null}
                aria-label="Sign in with Microsoft"
              >
                {socialLoginLoading === "azure" ? (
                  <CircularProgress className="mr-1 sm:mr-2 h-4 w-4 text-[#00A4EF] animate-spin" />
                ) : (
                  <FaMicrosoft className="mr-1 sm:mr-2 h-4 w-4 text-[#00A4EF]" />
                )}
                <span className="hidden sm:inline">Microsoft</span>
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("facebook")}
                className="w-full h-11 sm:h-12 touch-manipulation"
                aria-label="Sign in with Facebook"
                disabled={socialLoginLoading !== null}
              >
                {socialLoginLoading === "facebook" ? (
                  <CircularProgress className="h-4 w-4 sm:h-5 sm:w-5 text-[#1877F2] animate-spin" aria-hidden="true" />
                ) : (
                  <FaFacebook className="h-4 w-4 sm:h-5 sm:w-5 text-[#1877F2]" aria-hidden="true" />
                )}
                <span className="sr-only">Facebook</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("twitter")}
                aria-label="Sign in with Twitter"
                className="w-full h-11 sm:h-12 touch-manipulation"
                disabled={socialLoginLoading !== null}
              >
                {socialLoginLoading === "twitter" ? (
                  <CircularProgress className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <FaXTwitter className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                )}
                <span className="sr-only">Twitter</span>
              </Button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">
                  Or continue with email
                </span>
              </div>
            </div>
          </div>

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
                <CircularProgress className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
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
                  // MAJOR-004 FIX: Show toast for navigation errors
                  setTimeout(() => {
                    toast({
                      title: "Navigation Error",
                      description: "Unable to navigate. Please refresh the page.",
                      variant: "destructive",
                    });
                  }, 0);
                }
              }}
            >
              <SchoolIcon className="mr-2.5 sm:mr-2 h-5 w-5 sm:h-4 sm:w-4" />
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
                  // MAJOR-004 FIX: Show toast for navigation errors
                  setTimeout(() => {
                    toast({
                      title: "Navigation Error",
                      description: "Unable to navigate. Please refresh the page.",
                      variant: "destructive",
                    });
                  }, 0);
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
