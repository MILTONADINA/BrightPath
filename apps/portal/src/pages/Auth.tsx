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
import { supabase } from "@/lib/auth/supabase-client";
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import { prodConsole } from "@/lib/production-logger";
import { useAuthRedirect } from "@/hooks/useAuthRedirect";
import { PasswordResetForm, RedirectMessage } from "./PasswordResetForm";
import Alert from "@mui/material/Alert";
import { isAmbiguousTransportFailure } from "@/lib/ux/ux-effect-confirmation";
import { EMAIL_SHAPE, preAuthFailureMessage, UX_FORM_COPY, UX_NEXT_ACTION_COPY } from "@/components/ux/ux-form-errors";
import { AuthFooterLinks } from "./AuthFooterLinks";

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
  const [loginError, setLoginError] = useState<string | null>(null);

  const safeNavigate = (path: string) => {
    try {
      void navigate(path); // navigate result is handled by the router
    } catch (error) {
      prodConsole.error("[Auth] Navigation error:", error);
      setTimeout(() => {
        toast({ title: "Navigation Error", description: "Unable to navigate. Please refresh the page.", variant: "destructive" });
      }, 0);
    }
  };

  // FR-009: one neutral sentence for every pre-auth failure (never branch on
  // whether an account exists); entered values are kept on any rejection.
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setLoginError(null);
    try {
      const result = await loginWithUsernameOrEmail(email, password);
      if (!result.success) {
        setLoginError(preAuthFailureMessage(result.error));
        return;
      }
      setTimeout(() => toast({ title: "Welcome back!", description: "Logged in successfully" }), 0);
    } catch (error: unknown) {
      prodConsole.error("[Auth] sign-in failed");
      setLoginError(isAmbiguousTransportFailure(error) ? UX_NEXT_ACTION_COPY.WAIT_AND_RETRY : preAuthFailureMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail || !EMAIL_SHAPE.test(resetEmail.trim())) {
      setTimeout(() => toast({ title: "Check the address", description: UX_FORM_COPY.resetFormat, variant: "destructive" }), 0);
      return;
    }
    setIsResettingPassword(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      const status = (error as { status?: number } | null)?.status;
      // Only a rate limit or an outage changes the copy; account state never does.
      if (error && (status === 429 || status === undefined || status >= 500)) {
        setTimeout(() => toast({ title: "Not sent yet", description: UX_NEXT_ACTION_COPY.WAIT_AND_RETRY, variant: "destructive" }), 0);
        return;
      }
      setTimeout(() => toast({ title: "Check your email", description: UX_FORM_COPY.resetRequested }), 0);
      setShowPasswordReset(false);
    } catch {
      setTimeout(() => toast({ title: "Not sent yet", description: UX_NEXT_ACTION_COPY.WAIT_AND_RETRY, variant: "destructive" }), 0);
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
        handlePasswordReset={(a0) => { void handlePasswordReset(a0); /* handlePasswordReset catches its own errors */ }}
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
          onSubmit={(e) => { void handleLogin(e); /* handleLogin catches its own errors */ }}
          noValidate
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          {loginError ? <Alert severity="error" role="alert" data-ux-preauth-error>{loginError}</Alert> : null}
          <TextField
            id="email-login"
            label="Email"
            type="email"
            placeholder="your.email@school.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            fullWidth
            size="small"
            helperText="Use the email address registered with your school"
            slotProps={{ htmlInput: { autoComplete: "username" } }}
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

        {/* Footer help text + resume link (extracted to keep this file ≤300) */}
        <AuthFooterLinks />
      </Paper>
    </Box>
  );
}

export default Auth;
