import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";
import { useToast } from "@/hooks/useToast";
import { useNavigate } from "react-router-dom";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { SocialLoginButtons } from "@/components/auth/SocialLoginButtons";
import { supabase } from "@/integrations/supabase/client";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { prodConsole } from "@/lib/production-logger";
import { useAuthRedirect } from "@/hooks/useAuthRedirect";
import { PasswordResetForm, RedirectMessage } from "./PasswordResetForm";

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

  const safeNavigate = (path: string) => {
    try {
      navigate(path);
    } catch (error) {
      prodConsole.error("[Auth] Navigation error:", error);
      setTimeout(() => {
        toast({ title: "Navigation Error", description: "Unable to navigate. Please refresh the page.", variant: "destructive" });
      }, 0);
    }
  };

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
      <PasswordResetForm
        resetEmail={resetEmail}
        setResetEmail={setResetEmail}
        isResettingPassword={isResettingPassword}
        handlePasswordReset={handlePasswordReset}
        onBack={() => setShowPasswordReset(false)}
      />
    );
  }

  // Show redirect message for already logged in users
  if (showRedirectMessage) {
    return <RedirectMessage />;
  }

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        p: { xs: 2, sm: 3 },
        bgcolor: "background.default",
      }}
    >
      <Paper
        elevation={3}
        sx={{ width: "100%", maxWidth: 440, p: { xs: 3, sm: 4 }, borderRadius: 3 }}
      >
        {/* Header */}
        <Box sx={{ textAlign: "center", mb: 3.5 }}>
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: "16px",
              bgcolor: "primary.main",
              color: "primary.contrastText",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              mb: 1.75,
            }}
          >
            <SchoolIcon sx={{ fontSize: 30 }} />
          </Box>
          <Typography
            variant="h4"
            sx={{
              fontFamily: '"Fraunces", Georgia, "Times New Roman", serif',
              fontWeight: 600,
              letterSpacing: "-0.015em",
              mb: 0.5,
            }}
          >
            Welcome back
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Sign in to your BrightPath school portal
          </Typography>
        </Box>

        {/* Social login */}
        <SocialLoginButtons user={user} />

        {/* Email/password form */}
        <Box
          component="form"
          onSubmit={handleLogin}
          noValidate
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          <TextField
            id="email-login"
            label="Email or Username"
            type="text"
            placeholder="your.email@school.edu or username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            fullWidth
            size="small"
            helperText="You can log in with your email address or username"
            inputProps={{ autoComplete: "email" }}
          />

          <PasswordInput
            id="password"
            value={password}
            onChange={setPassword}
            placeholder=""
            required
            showStrength={false}
            label="Password"
          />

          <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
            <Link
              component="button"
              type="button"
              variant="body2"
              onClick={() => setShowPasswordReset(true)}
              sx={{ fontWeight: 500 }}
            >
              Forgot password?
            </Link>
          </Box>

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={isSubmitting}
            sx={{ height: 44, fontWeight: 600, textTransform: "none" }}
          >
            {isSubmitting && (
              <CircularProgress size={18} sx={{ mr: 1, color: "inherit" }} />
            )}
            Sign in
          </Button>
        </Box>

        {/* Divider + signup/invitation */}
        <Divider sx={{ my: 2.5 }}>
          <Typography variant="caption" color="text.secondary">
            Or
          </Typography>
        </Divider>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Button
            variant="contained"
            fullWidth
            onClick={() => safeNavigate("/school-admin/signup")}
            startIcon={<SchoolIcon />}
            sx={{ height: 44, textTransform: "none", fontWeight: 600 }}
          >
            Sign up
          </Button>

          <Button
            variant="outlined"
            fullWidth
            onClick={() => safeNavigate("/accept-invitation")}
            sx={{ height: 44, textTransform: "none" }}
          >
            Have an invitation? Activate your account
          </Button>
        </Box>

        {/* Footer info */}
        <Box sx={{ mt: 2.5, textAlign: "center" }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
            Staff, students, and parents are added by school administrators.
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
            Contact your IT department if you need access.
          </Typography>
        </Box>

        <Box sx={{ mt: 1.5, textAlign: "center" }}>
          <Link
            component="button"
            type="button"
            variant="caption"
            color="text.disabled"
            onClick={() => navigate("/resume-signup")}
            sx={{
              "&:hover": { color: "text.secondary" },
            }}
          >
            Started signing up? Resume your registration
          </Link>
        </Box>
      </Paper>
    </Box>
  );
}

export default Auth;
