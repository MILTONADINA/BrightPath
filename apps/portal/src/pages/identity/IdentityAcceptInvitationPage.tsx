/**
 * /identity/accept#t=... (US-21.3, FR-019, FR-026, FR-007; feature 96 O-96-3
 * fragment form; the legacy ?token= query is still read). The token is
 * read from the link into memory only: never into a query key, storage or a
 * log. Every definitive failure (including a missing or malformed link) shows
 * the one generic refusal; an unanswered request stays pending and is retried
 * under the same intent id.
 *
 * OWNER-INVITE-001 Option A: the emailed link is the ACCOUNT_SETUP ceremony
 * link and carries `purpose=setup`. The invitee types the address the mail was
 * sent to and their password; the page then runs the BFF setup ceremony
 * (GET-less POST /auth/web-session/setup/complete, which creates the invited
 * subject server-side when none exists), signs in through the BFF, accepts the
 * invitation and refreshes the session's roles so the invitee lands on the
 * invited role's home. A link without the setup purpose keeps the accept-only
 * path for an invitee who already holds a session.
 */
import { useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { acceptIdentityInvitation } from "@/lib/api/identity/identity-api";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import {
  currentWebSessionPrincipal,
  webSessionLogin,
  webSessionLogout,
  WebSessionError,
} from "@/lib/api/auth/web-session";
import { SignInMfaStep } from "@/components/auth-ceremonies/mfa/SignInMfaStep";
import { ceremonyFailureCopy } from "@/lib/web-session/bff-ceremonies-client";
import {
  completeInvitationSetup,
  isInvitationSetupFragment,
} from "@/lib/web-session/invitation-setup-client";
import {
  AcceptInvitationView,
  type AcceptInvitationState,
} from "@/components/identity/AcceptInvitationView";
import { IDENTITY_MUTATION_OPTIONS, useIdentityIntent } from "@/components/identity/identity-state";
import { useAuth } from "@/contexts/AuthContext";

const TOKEN_SHAPE = /^[0-9a-f]{64}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIGN_IN_UNAVAILABLE = "Sign-in is temporarily unavailable. Please try again shortly.";

export default function IdentityAcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const intent = useIdentityIntent();
  const { refreshUserData } = useAuth();
  const [token] = useState(
    () => new URLSearchParams(hash.replace(/^#/, "")).get("t") ?? searchParams.get("token") ?? "",
  );
  // The setup artifact is read once from the fragment, before anything strips it.
  const [setup] = useState(() => isInvitationSetupFragment(hash));
  const [state, setState] = useState<AcceptInvitationState>(() =>
    TOKEN_SHAPE.test(token) ? "ready" : "refused",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [mfaResume, setMfaResume] = useState<(() => void) | null>(null);
  // Sessions minted before the tenant is bound are refused afterwards: sign in again.
  const tenantlessAtAccept = useRef(false);

  const accept = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: () => acceptIdentityInvitation({ intent_id: intent.current(), token }),
    onSuccess: () => {
      intent.rotate();
      setState("accepted");
    },
    onError: (error) => {
      const outcome = mapIdentityError(error, "accept");
      if (outcome.kind === "indeterminate" || outcome.kind === "offline") {
        setState("pending");
        return;
      }
      if (outcome.kind === "reauth") {
        setState("signin");
        return;
      }
      intent.rotate();
      if (outcome.kind === "unavailable") setState("unavailable");
      else if (outcome.kind === "quota") setState("quota");
      else setState("refused");
    },
  });

  /** Setup link: ceremony, sign-in, acceptance, refreshed roles, dashboard. */
  const submitSetup = async (event: FormEvent) => {
    event.preventDefault();
    if (!online || state === "submitting") return;
    setMessage(null);
    const errors: Record<string, string> = {};
    if (!EMAIL.test(email.trim())) errors.email = "Enter the address this invitation was sent to";
    if (password.length === 0) errors.password = "Enter your password";
    if (password !== confirmPassword) errors.confirmPassword = "Passwords don't match";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setState("submitting");
    let setupOutcome: Awaited<ReturnType<typeof completeInvitationSetup>>;
    try {
      setupOutcome = await completeInvitationSetup(
        token,
        email,
        password,
        undefined,
        intent.current(),
      );
    } catch {
      setState("unavailable");
      return;
    }
    if (!setupOutcome.ok) {
      if (setupOutcome.failure === "password_policy") {
        setState("ready");
        setFieldErrors({ password: ceremonyFailureCopy("password_policy") });
        return;
      }
      if (setupOutcome.failure === "degraded" || setupOutcome.failure === "disabled") {
        setState("unavailable");
        return;
      }
      // One generic refusal for unknown, used, expired or swapped links.
      intent.rotate();
      setState("refused");
      return;
    }

    let principal;
    try {
      principal = await webSessionLogin(email.trim().toLowerCase(), password);
    } catch (error) {
      // An invitee who already had an account keeps the existing password.
      setState("signin");
      setMessage(
        error instanceof WebSessionError && error.failure !== "unavailable"
          ? error.message
          : SIGN_IN_UNAVAILABLE,
      );
      return;
    }
    if (principal.mfaRequired) {
      setMfaResume(() => () => void acceptAndRebind());
      return;
    }
    await acceptAndRebind();
  };

  /** Redeem, then sign in again: the session was minted before the tenant was
   * bound, and the server refuses a session whose tenant changed under it. */
  const acceptAndRebind = async () => {
    setMfaResume(null);
    try {
      await accept.mutateAsync();
    } catch {
      return; // onError already set the state.
    }
    let rebound;
    try {
      rebound = await webSessionLogin(email.trim().toLowerCase(), password);
    } catch {
      setState("signin");
      setMessage(SIGN_IN_UNAVAILABLE);
      return;
    }
    if (rebound.mfaRequired) {
      setMfaResume(() => () => void finish());
      return;
    }
    await finish();
  };

  const finish = async () => {
    setMfaResume(null);
    // Gap 10: the new role is now live in the session, so the invitee lands on
    // the invited role's dashboard instead of a role-less landing page.
    await refreshUserData().catch(() => undefined);
    void navigate("/dashboard", { replace: true });
  };

  if (mfaResume) {
    return (
      <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
        <Paper component="main" sx={{ width: "100%", maxWidth: 480, p: { xs: 2, sm: 4 } }}>
          <SignInMfaStep
            onElevated={() => mfaResume()}
            onCancel={() => {
              setMfaResume(null);
              setState("signin");
            }}
          />
        </Paper>
      </Box>
    );
  }

  if (setup && state !== "refused" && state !== "unavailable") {
    const submitting = state === "submitting";
    return (
      <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
        <Paper component="main" sx={{ width: "100%", maxWidth: 520, p: { xs: 2, sm: 4 } }}>
          <Stack spacing={2}>
            <Typography variant="h5" component="h1">
              Set your password and join
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Use the address this invitation was sent to. If you already had an account, enter your
              existing password instead.
            </Typography>
            {!online ? <Alert severity="warning">You are offline.</Alert> : null}
            {message ? (
              <Alert severity="error" role="alert">
                {message}
              </Alert>
            ) : null}
            <Box component="form" onSubmit={(e) => void submitSetup(e)} noValidate>
              <Stack spacing={2}>
                <TextField
                  id="accept-email"
                  label="Your email address"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={!!fieldErrors.email}
                  helperText={fieldErrors.email}
                  required
                  fullWidth
                />
                <TextField
                  id="accept-password"
                  label={state === "signin" ? "Your existing password" : "Create password"}
                  type="password"
                  autoComplete={state === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={!!fieldErrors.password}
                  helperText={fieldErrors.password}
                  required
                  fullWidth
                />
                <TextField
                  id="accept-password-confirm"
                  label="Confirm password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  error={!!fieldErrors.confirmPassword}
                  helperText={fieldErrors.confirmPassword}
                  required
                  fullWidth
                />
                <Button type="submit" variant="contained" disabled={submitting} sx={{ minHeight: 44 }}>
                  {submitting ? <CircularProgress size={18} sx={{ mr: 1 }} /> : null}
                  {state === "signin" ? "Sign in & accept invitation" : "Set password & accept invitation"}
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Paper>
      </Box>
    );
  }

  return (
    <AcceptInvitationView
      state={state}
      online={online}
      onAccept={() => {
        tenantlessAtAccept.current = currentWebSessionPrincipal()?.tenantId === null;
        if (online && !accept.isPending) accept.mutate();
      }}
      onContinue={() => {
        if (tenantlessAtAccept.current) {
          void webSessionLogout().catch(() => undefined).finally(() => navigate("/auth", { replace: true }));
          return;
        }
        void navigate("/dashboard"); // void: router navigation does not reject unhandled
      }}
    />
  );
}
