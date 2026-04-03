import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { useToast } from "@/hooks/useToast";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { useNavigate, useLocation } from "react-router-dom";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";

import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { prodConsole } from "@/lib/production-logger";
import { Box } from "@mui/material";

function Auth() {
  const { user, hasRole, isLoading, roles, profile } = useAuth();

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

    if (isLoading || !user) {
      if (isLoading) prodConsole.log('[Auth] Loading state...');
      return;
    }

    // FIX: Wait for profile to be loaded
    // AuthContext's isLoading may become false before profile is fully set
    // due to async nature of the Supabase query. We need profile to make routing decisions.
    if (!profile) {
      prodConsole.log('[Auth] Profile not yet loaded, waiting...');
      return;
    }

    // FIX: Wait for roles to load for users who have completed onboarding
    // This prevents the race condition where we redirect to /setup-required
    // before roles have been fetched from the database
    const isOnboardingComplete = 'onboarding_complete' in profile && profile.onboarding_complete === true;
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
      <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 3 }}>
        <Card sx={{ width: '100%', maxWidth: 'md', boxShadow: 3 }}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, textAlign: 'center', px: 3, pt: 4 }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <SchoolIcon
                sx={{ height: 48, width: 48, color: 'primary.main' }}
                aria-hidden="true"
              />
            </Box>
            <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              Reset Password
            </Box>
            <CardDescription sx={{ fontSize: '1rem' }}>
              Enter your email to receive a password reset link
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ px: 3, pb: 4 }}>
            <Box component="form"
              onSubmit={handlePasswordReset}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            >
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Label htmlFor="reset-email" sx={{ fontSize: '0.875rem' }}>
                  Email address
                </Label>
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
                <Button
                  type="submit"
                  sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
                  disabled={isResettingPassword}
                >
                  {isResettingPassword && (
                    <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  )}
                  Send Reset Link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
                  onClick={() => setShowPasswordReset(false)}
                >
                  Back to Login
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  // MAJOR-003 FIX: Show loading message for already logged in users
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
            <SchoolIcon
              sx={{ height: 48, width: 48, color: 'primary.main' }}
              aria-hidden="true"
            />
          </Box>
          <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            School Portal Login
          </Box>
          <CardDescription sx={{ fontSize: '1rem' }}>
            Sign in with your username or email address
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ px: 3, pb: 4 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("google")}
                sx={{ width: '100%', height: 48, fontSize: '1rem' }}
                disabled={socialLoginLoading !== null}
                aria-label="Sign in with Google"
              >
                {socialLoginLoading === "google" ? (
                  <CircularProgress sx={{ mr: 1, height: 20, width: 20, animation: 'spin 1s linear infinite' }} />
                ) : (
                  <Box component="span" sx={{ mr: '8px', height: 20, width: 20, display: 'inline-flex' }}><FcGoogle /></Box>
                )}
                <Box component="span">Google</Box>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("azure")}
                sx={{ width: '100%', height: 48, fontSize: '1rem' }}
                disabled={socialLoginLoading !== null}
                aria-label="Sign in with Microsoft"
              >
                {socialLoginLoading === "azure" ? (
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite', color: '#00A4EF' }} />
                ) : (
                  <Box component="span" sx={{ mr: '8px', height: 16, width: 16, display: 'inline-flex', color: '#00A4EF' }}><FaMicrosoft /></Box>
                )}
                <Box component="span">Microsoft</Box>
              </Button>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("facebook")}
                sx={{ width: '100%', height: 48 }}
                aria-label="Sign in with Facebook"
                disabled={socialLoginLoading !== null}
              >
                {socialLoginLoading === "facebook" ? (
                  <CircularProgress sx={{ height: 20, width: 20, animation: 'spin 1s linear infinite', color: '#1877F2' }} aria-hidden="true" />
                ) : (
                  <Box component="span" sx={{ height: 20, width: 20, display: 'inline-flex', color: '#1877F2' }} aria-hidden="true"><FaFacebook /></Box>
                )}
                <span className="sr-only">Facebook</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup("twitter")}
                aria-label="Sign in with Twitter"
                sx={{ width: '100%', height: 48 }}
                disabled={socialLoginLoading !== null}
              >
                {socialLoginLoading === "twitter" ? (
                  <CircularProgress sx={{ height: 20, width: 20, animation: 'spin 1s linear infinite' }} aria-hidden="true" />
                ) : (
                  <Box component="span" sx={{ height: 20, width: 20, display: 'inline-flex' }} aria-hidden="true"><FaXTwitter /></Box>
                )}
                <span className="sr-only">Twitter</span>
              </Button>
            </Box>

            <Box sx={{ position: 'relative' }}>
              <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
                <Box component="span" sx={{ width: '100%', borderTop: 1, borderColor: 'divider' }} />
              </Box>
              <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <Box component="span" sx={{ bgcolor: 'background.default', px: 1, color: 'text.secondary' }}>
                  Or continue with email
                </Box>
              </Box>
            </Box>
          </Box>

          <Box component="form" onSubmit={handleLogin} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Label htmlFor="email-login" sx={{ fontSize: '0.875rem' }}>
                Email or Username
              </Label>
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
            <Button
              type="submit"
              sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
              disabled={isSubmitting}
            >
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
                <Box component="span" sx={{ bgcolor: 'background.paper', px: 1, color: 'text.secondary' }}>
                  Or
                </Box>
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
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[Auth] Navigation error:", error);
                    })
                    .catch(() => {});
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
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error("[Auth] Navigation error:", error);
                    })
                    .catch(() => {});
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
          </Box>

          <Box sx={{ mt: 2.5, textAlign: 'center', fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <p>
              Staff, students, and parents are added by school administrators.
            </p>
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
