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
import { loginWithUsernameOrEmail } from "@/lib/auth/usernameAuth";
import {
  isPasswordRecoveryAvailable,
  requestPasswordRecovery,
} from "@/lib/auth/password-recovery-request";
import { prodConsole } from "@/lib/production-logger";
import { useAuthRedirect } from "@/hooks/useAuthRedirect";
import { useAuth } from "@/contexts/AuthContext";
import { getPortalSessionMode } from "@/lib/web-session/session-mode";
import { useBffSessionState } from "@/lib/web-session/use-bff-session";
import {
  noticeForState,
  SessionNoticeBanner,
  SessionNoticePage,
} from "@/lib/web-session/SessionNotice";
import { PasswordResetForm, RedirectMessage } from "./PasswordResetForm";
import { AuthFooterLinks } from "./AuthFooterLinks";
import { useMfaCeremonyRedirect } from "./auth/mfa-ceremony-redirect.helper";

/**
 * Sign-in page. Feature 42: in BFF mode the password ceremony runs only
 * through NestJS (AuthContext.signIn -> POST /auth/web-session/login); there
 * are no OAuth/passkey/magic-link/OTP buttons (OWNER-IDENTITY-001) and the
 * page shows the explicit auth-unavailable state when the BFF is disabled.
 */
function Auth() {
  const { showRedirectMessage } = useAuthRedirect();
  const { signIn } = useAuth();
  const mode = getPortalSessionMode();
  const sessionState = useBffSessionState();
  const navigate = useNavigate();
  const { toast } = useToast();
  useMfaCeremonyRedirect(mode);

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const result: { success: boolean; error?: string } =
        mode === "bff"
          ? await signIn(email, password).then(({ error }) =>
              error ? { success: false, error: error.message } : { success: true },
            )
          : await loginWithUsernameOrEmail(email, password);
      if (!result.success) {
        const description = result.error || "Please check your credentials";
        setTimeout(() => toast({ title: "Login failed", description, variant: "destructive" }), 0);
        return;
      }
      setTimeout(() => {
        toast({ title: "Welcome back!", description: "Logged in successfully" });
      }, 0);
    } catch {
      // Generic copy only: a thrown detail could disclose account state.
      setTimeout(() => {
        toast({ title: "Error", description: "Sign-in failed. Please try again.", variant: "destructive" });
      }, 0);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResettingPassword(true);

    try {
      const result = await requestPasswordRecovery(resetEmail);
      if (!result.ok) {
        setTimeout(() => {
          toast({ title: "Error", description: result.message, variant: "destructive" });
        }, 0);
        return;
      }
      setTimeout(() => {
        toast({ title: "Reset Email Sent", description: "If this address can sign in, we sent a link." });
      }, 0);
      setShowPasswordReset(false);
      setResetEmail("");
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Explicit auth-unavailable state: no fallback to a browser session.
  if (mode === "unavailable") {
    return <SessionNoticePage kind="disabled" />;
  }

  // Recovery is a NestJS ceremony that does not exist yet (deny by default).
  if (showPasswordReset && !isPasswordRecoveryAvailable()) {
    return (
      <SessionNoticePage
        kind="recoveryUnavailable"
        actionLabel="Back to sign in"
        onAction={() => setShowPasswordReset(false)}
      />
    );
  }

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

        {/* Session state (ended, unavailable, offline); no social sign-in. */}
        {mode === "bff" && noticeForState(sessionState) && (
          <SessionNoticeBanner kind={noticeForState(sessionState)!} />
        )}

        {/* Email/password form */}
        <Box
          component="form"
          onSubmit={(e) => { void handleLogin(e); /* handleLogin catches its own errors */ }}
          noValidate
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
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
          {mode === "legacy" && (
            <Button
              variant="contained"
              fullWidth
              onClick={() => safeNavigate("/school-admin/signup")}
              startIcon={<SchoolIcon />}
              sx={{ height: 44, textTransform: "none", fontWeight: 600 }}
            >
              Sign up
            </Button>
          )}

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
