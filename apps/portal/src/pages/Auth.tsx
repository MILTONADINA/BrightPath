import { useEffect, useRef, useState } from "react";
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
import { loginFailureCopy } from "@/lib/auth/pre-auth-copy";
import { submitPasswordReset } from "./auth-password-reset.helper";
import { prodConsole } from "@/lib/production-logger";
import { useAuthRedirect } from "@/hooks/useAuthRedirect";
import { PasswordResetForm, RedirectMessage } from "./PasswordResetForm";
import Alert from "@mui/material/Alert";
import { isAmbiguousTransportFailure } from "@/lib/ux/ux-effect-confirmation";
import { preAuthFailureMessage, UX_NEXT_ACTION_COPY } from "@/components/ux/ux-form-errors";
import { AuthFooterLinks } from "./AuthFooterLinks";
import { SignInMfaStep } from "@/components/auth-ceremonies/mfa/SignInMfaStep";
import { currentWebSessionPrincipal, webSessionLogout } from "@/lib/api/auth/web-session";
import { clearMfaRequired, useMfaCeremonyRedirect } from "./auth/mfa-ceremony-redirect.helper";
import { getPortalSessionMode } from "@/lib/web-session/session-mode";
import { ErrorState } from "@/components/shared/ErrorState";

function Auth() {
  // US-05.4: a live session the server still holds at aal1 under require_mfa.
  const [mfaStep, setMfaStep] = useState(() => currentWebSessionPrincipal()?.mfaRequired === true);
  // The post-login redirect holds while the two-step sign-in is open.
  const { showRedirectMessage, refreshUserData } = useAuthRedirect(mfaStep);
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
  const refusalRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (loginError) refusalRef.current?.focus(); }, [loginError]);
  // Feature 42 FR-001: BFF mode sends MFA_REQUIRED to /auth/mfa unless this page's step is open or its login is in flight.
  useMfaCeremonyRedirect(getPortalSessionMode(), mfaStep || isSubmitting);
  // A failed post-challenge reload keeps the redirect hold (never route on empty data).
  const [reloadError, setReloadError] = useState<unknown>(null);

  // Profile/roles were read at aal1 (403, empty): only a successful reload releases the hold.
  const reloadThenRelease = () => {
    setReloadError(null);
    void refreshUserData().then(
      () => {
        clearMfaRequired(); // aal2 confirmed and live reads succeeded: the aal1 denial flag is stale
        setMfaStep(false);
        toast({ title: "Welcome back!", description: "Logged in successfully" });
      },
      (error: unknown) => setReloadError(error ?? new Error("reload failed")),
    );
  };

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
        // FR-008 (feature 25): identity-opaque copy; the entered email is kept.
        const copy = loginFailureCopy(result.error);
        setTimeout(() => { toast({ ...copy }); }, 0);
        // Feature 40 FR-009: the same neutral sentence, inline next to the form.
        setLoginError(preAuthFailureMessage(result.error));
        return;
      }
      if (currentWebSessionPrincipal()?.mfaRequired === true) {
        setMfaStep(true); // the server decides; the step re-reads assurance
        return;
      }
      setTimeout(() => {
        toast({ title: "Welcome back!", description: "Logged in successfully" });
      }, 0);
    } catch (error: unknown) {
      prodConsole.error("[Auth] sign-in failed");
      // ADR-005: a WebSessionError carries BFF-authored, identity-opaque copy;
      // everything else maps through the feature-25 pre-auth copy (FR-008).
      const isWebSessionError = error instanceof Error && error.name === "WebSessionError";
      const copy = isWebSessionError
        ? { title: "Error", description: (error as Error).message, variant: "destructive" as const }
        : loginFailureCopy(error);
      setTimeout(() => { toast({ ...copy }); }, 0);
      setLoginError(
        isWebSessionError
          ? (error as Error).message
          : isAmbiguousTransportFailure(error)
            ? UX_NEXT_ACTION_COPY.WAIT_AND_RETRY
            : preAuthFailureMessage(error),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPasswordReset(resetEmail, { toast, setShowPasswordReset, setResetEmail, setIsResettingPassword });
  };

  // Two-step sign-in comes before any redirect: business reads stay 403 until aal2.
  if (mfaStep) {
    return (
      <Box sx={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", p: { xs: 2, sm: 3 } }}>
        <Paper elevation={3} sx={{ width: "100%", maxWidth: 480, p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
          {reloadError ? (
            <ErrorState
              error={reloadError}
              title="Unable to load your account"
              message="You are signed in, but your account details could not be loaded. Try again in a moment."
              retry={reloadThenRelease}
              retryLabel="Try again"
            />
          ) : (
            <SignInMfaStep
              onElevated={reloadThenRelease}
              onCancel={() => { void webSessionLogout().catch(() => undefined).finally(() => setMfaStep(false)); }}
            />
          )}
        </Paper>
      </Box>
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


        {/* Email/password form */}
        <Box
          component="form"
          onSubmit={(e) => { void handleLogin(e); /* handleLogin catches its own errors */ }}
          noValidate
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          {loginError ? <Alert ref={refusalRef} tabIndex={-1} severity="error" role="alert" data-ux-preauth-error>{loginError}</Alert> : null}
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
            autoCompleteMode="current-password"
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
          {/* Self-service sign-up is off in release 1 (OWNER-IDENTITY-001). */}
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
