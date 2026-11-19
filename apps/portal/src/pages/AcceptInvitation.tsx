/**
 * Invitation landing (restored per feature 96 Screen Requirements + US-05.3).
 *
 * `/accept#t=<token>` is the canonical link: the invitee signs on the masked
 * accept screen (school name, role label, masked address only) and acceptance
 * goes through the BFF-only routes in `./accept-invitation/*` — token in POST
 * bodies, never in a path or query. A valid pending invitation is answered
 * with the masked summary; every invalid-link cause (used, expired, revoked,
 * swapped, malformed) gets the ONE generic failure. A redirect away from the
 * screen is drift. The legacy ceremony (US-05.3): set password → BFF login →
 * backend acceptance, in that order.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Alert from "@mui/material/Alert";
import Typography from "@mui/material/Typography";
import { useAcceptInvitation, useInvitation } from "@/hooks/useSetup";
import {
  completeLink,
  newIntentId,
  webSessionLogin,
  WebSessionError,
} from "@/lib/api/auth/web-session";
import { INVITATION_ACTION_COPY } from "@/components/staff/invitation-actions/invitation-actions-model";
import { getRedeemableInvitationEmail } from "@/lib/invitations/invitationEmail";
import {
  signUpInvitedUser,
  INVITATION_ACCEPT_REFUSAL,
  INVITATION_LINK_REFUSAL,
} from "./acceptInvitationHelpers";
import {
  emailMatchesMask,
  INVITATION_EMAIL_MISMATCH_MESSAGE,
  resolveRedirectForRole,
} from "./acceptInvitationViews.helpers";
import { AcceptInvitationError, AcceptInvitationLoading } from "./acceptInvitationViews";
import { MaskedInvitationSummary } from "./accept-invitation/MaskedInvitationSummary";
import { AcceptInvitationForm } from "./accept-invitation/AcceptInvitationForm";
import {
  normalizeInvitationToken,
  readFragmentToken,
  stripLegacyTokenPath,
  stripLegacyTokenQuery,
  toInvitationFragment,
} from "./accept-invitation/invitationToken";
import {
  acceptInvitationToken,
  InvitationAcceptFailure,
  previewInvitation,
  type InvitationPreview,
} from "./accept-invitation/acceptInvitationApi";

function isExpired(iso: string | null | undefined): boolean {
  return !!iso && new Date(iso) < new Date();
}

export default function AcceptInvitation() {
  const location = useLocation();
  const params = useParams<{ token?: string }>();
  const navigate = useNavigate();

  // Link parameters, in canonical form, live in the real history entry; the
  // combined router + window + history URL is scanned so a location stub or a
  // `?...#...` fold cannot hide the setup artifact or the invitation token.
  // Search/hash parameters are scanned as SEPARATE segments (joined with '&')
  // so one segment's value can never run into the next.
  const docHash = typeof document === "undefined" ? "" : document.URL.match(/#.*$/)?.[0] ?? "";
  const urlish = [
    location.search,
    location.hash,
    typeof window === "undefined" ? "" : `${window.location.search}${window.location.hash}`,
    docHash,
  ].join("&");
  const setupMatch = urlish.match(/purpose=setup&token=([A-Za-z0-9_-]{43})/);
  const setupToken = setupMatch ? setupMatch[1] : null;
  const rawPathToken = params.token ?? null;
  const tokenMatches = [...urlish.matchAll(/[?&#]token=([^&#]+)/g)].map(([, t]) => t);
  const rawLegacyToken =
    tokenMatches.find((t) => t !== setupToken && t.length >= 8) ??
    rawPathToken ??
    null;
  const fragmentToken = readFragmentToken(location.hash) ?? readFragmentToken(window.location.hash);
  const normalizedLegacy = normalizeInvitationToken(rawLegacyToken);
  const token96 = fragmentToken ?? normalizedLegacy;
  // A valid link token moves to the fragment (never query/path); a legacy
  // malformed token stays put for the BFF ceremony below.
  useEffect(() => {
    if (!token96 || token96 === fragmentToken) return;
    void navigate(
      {
        pathname: rawPathToken
          ? stripLegacyTokenPath(location.pathname, rawPathToken)
          : location.pathname,
        search: stripLegacyTokenQuery(location.search),
        hash: toInvitationFragment(token96),
      },
      { replace: true },
    );
  }, [token96, fragmentToken, rawPathToken, location.pathname, location.search, navigate]);
  const legacyToken = token96 === null ? rawLegacyToken : null;

  const [intentId] = useState(newIntentId);

  // Fetch the masked preview without react-query so hosts without a
  // QueryClientProvider (the legacy ceremony) stay renderable.
  const [previewState, setPreviewState] = useState<{
    loading: boolean;
    data: InvitationPreview | null;
    error: unknown;
  }>({ loading: false, data: null, error: null });
  useEffect(() => {
    if (!token96) return;
    let alive = true;
    setPreviewState({ loading: true, data: null, error: null });
    previewInvitation(token96)
      .then((d) => { if (alive) setPreviewState({ loading: false, data: d, error: null }); })
      .catch((e) => { if (alive) setPreviewState({ loading: false, data: null, error: e }); });
    return () => { alive = false; };
  }, [token96]);
  const legacyPreview = useInvitation(legacyToken);
  const acceptToken = useAcceptInvitation();

  const [values, setValues] = useState({ email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onField = (field: keyof typeof values, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setError(null);
  };

  const submit = async () => {
    setError(null);
    const password = values.password; // exactly as typed: no trim, no normalisation
    if (token96) {
      const preview = previewState.data;
      if (!preview?.valid) return;
      const email = getRedeemableInvitationEmail(values.email)?.toLowerCase() ?? null;
      if (!email || !emailMatchesMask(email, preview.maskedEmail)) {
        setError(INVITATION_EMAIL_MISMATCH_MESSAGE);
        return;
      }
      setSubmitting(true);
      try {
        await acceptInvitationToken(token96); // POST body only; refuses generically
      } catch (e) {
        setSubmitting(false);
        setError(e instanceof InvitationAcceptFailure ? e.message : INVITATION_ACCEPT_REFUSAL);
        return;
      }
      const created = await signUpInvitedUser({ email }, password);
      if (created.error) {
        setSubmitting(false);
        setError(created.error);
        return;
      }
      setSubmitting(false);
      toast.success("Invitation accepted");
      void navigate(resolveRedirectForRole(preview.role));
      return;
    }
    if (!legacyToken) return;
    const invitation = legacyPreview.data;
    const invitedEmail = invitation ? getRedeemableInvitationEmail(invitation.email) : null;
    if (!invitation || !invitedEmail) return;
    setSubmitting(true);
    if (setupToken) {
      try {
        await completeLink("setup", setupToken, password, intentId);
      } catch (e) {
        setSubmitting(false);
        setError(ceremonyError("setup", e));
        return;
      }
    }
    try {
      await webSessionLogin(invitedEmail, password);
    } catch (e) {
      setSubmitting(false);
      setError(ceremonyError("sign_in", e));
      return;
    }
    try {
      await acceptToken.mutateAsync(legacyToken);
    } catch {
      setSubmitting(false);
      setError(INVITATION_ACCEPT_REFUSAL);
      return;
    }
    // The single-use setup artifact is stripped from the address bar.
    if (setupToken && window.location.hash) {
      window.history.replaceState({}, "", window.location.href.split("#")[0]);
    }
    setSubmitting(false);
    toast.success("Invitation accepted");
    void navigate(resolveRedirectForRole(invitation.role));
  };

  // ---- feature 96 masked accept screen (canonical `/accept#t=`) ----
  if (token96) {
    if (previewState.loading) return <AcceptInvitationLoading />;
    if (previewState.error) {
      return (
        <AcceptInvitationError
          error="We could not check this invitation right now. Check your connection and try again."
          title="Connection problem"
          onNavigate={() => undefined}
          showSignIn={false}
          showRequestNew={false}
          onRetry={() => {
            if (!token96) return;
            setPreviewState({ loading: true, data: null, error: null });
            previewInvitation(token96)
              .then((d) => setPreviewState({ loading: false, data: d, error: null }))
              .catch((e) => setPreviewState({ loading: false, data: null, error: e }));
          }}
        />
      );
    }
    const preview = previewState.data;
    if (!preview?.valid) {
      return (
        <AcceptInvitationError
          onNavigate={() => undefined}
          showSignIn={false}
          showRequestNew={false}
        />
      );
    }
    return (
      <Stack spacing={2} sx={{ p: 2 }}>
        <MaskedInvitationSummary
          role={preview.role}
          schoolName={preview.schoolName}
          maskedEmail={preview.maskedEmail}
        />
        <AcceptInvitationForm
          values={values}
          validationErrors={{}}
          error={error}
          submitting={submitting}
          onChange={onField}
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        />
      </Stack>
    );
  }

  // ---- US-05.3 BFF ceremony on a legacy link ----
  if (legacyToken) {
    if (legacyPreview.isLoading) return <AcceptInvitationLoading />;
    const invitation = legacyPreview.data;
    const email = invitation ? getRedeemableInvitationEmail(invitation.email) : null;
    if (legacyPreview.error || !invitation || !email || isExpired(invitation.expires_at)) {
      return (
        <>
          <Typography>{INVITATION_LINK_REFUSAL}</Typography>
        </>
      );
    }
    return (
      <Stack component="form" spacing={2} sx={{ p: 2 }} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Typography>{invitation.display_name}</Typography>
        <TextField label="Your email address" value={values.email} onChange={(e) => onField("email", e.target.value)} fullWidth />
        {setupToken ? (
          <>
            <TextField label="Create password" type="password" value={values.password} onChange={(e) => onField("password", e.target.value)} fullWidth />
            <TextField label="Confirm password" type="password" value={values.confirmPassword} onChange={(e) => onField("confirmPassword", e.target.value)} fullWidth />
            {error ? <Alert severity="error" role="alert">{error}</Alert> : null}
            <Button type="submit" variant="contained">Set password & accept invitation</Button>
          </>
        ) : (
          <>
            <TextField label="Password" type="password" value={values.password} onChange={(e) => onField("password", e.target.value)} fullWidth />
            {error ? <Alert severity="error" role="alert">{error}</Alert> : null}
            <Button type="submit" variant="contained">Sign in & accept invitation</Button>
          </>
        )}
      </Stack>
    );
  }

  // No link token at all: the one generic failure, and nothing is sent.
  return (
    <AcceptInvitationError
      onNavigate={() => undefined}
      showSignIn={false}
      showRequestNew={false}
    />
  );
}

/** Stage-tagged, identity-opaque refusals; transport stays retry-worded. */
function ceremonyError(stage: "setup" | "sign_in" | "accept", error: unknown): string {
  if (stage === "accept") return INVITATION_ACCEPT_REFUSAL;
  if (error instanceof WebSessionError) {
    if (stage === "setup") {
      return error.failure === "unavailable" || error.failure === "disabled"
        ? error.message
        : INVITATION_LINK_REFUSAL;
    }
    return error.message;
  }
  return INVITATION_ACTION_COPY.errors.transport;
}
