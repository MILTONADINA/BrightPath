/**
 * Feature 42 Screen Requirements: generic, identity-opaque session states
 * (auth-unavailable, degraded, offline, revoked/expired, disabled ceremonies).
 * MUI v7 only; announced to assistive technology through role="status"/"alert".
 */
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { BFF_COPY, type BffSessionState } from "./bff-session-types";

export type SessionNoticeKind =
  | "disabled"
  | "degraded"
  | "offline"
  | "reauth"
  | "oauthDisabled"
  | "recoveryUnavailable";

const TITLES: Record<SessionNoticeKind, string> = {
  disabled: "Sign-in unavailable",
  degraded: "Sign-in unavailable",
  offline: "You are offline",
  reauth: "Session ended",
  oauthDisabled: "Social sign-in is off",
  recoveryUnavailable: "Password recovery unavailable",
};

/** Map a session state to the notice it needs, if any. */
export function noticeForState(state: BffSessionState): SessionNoticeKind | null {
  if (state.kind === "reauth_required") return "reauth";
  if (state.kind === "unavailable") return state.reason;
  return null;
}

interface InlineProps {
  kind: SessionNoticeKind;
}

/** Inline banner for the sign-in form. */
export function SessionNoticeBanner({ kind }: InlineProps) {
  const severity = kind === "reauth" || kind === "offline" ? "warning" : "info";
  return (
    <Alert severity={severity} role={kind === "reauth" ? "alert" : "status"} sx={{ mb: 2 }}>
      {BFF_COPY[kind]}
    </Alert>
  );
}

interface PageProps extends InlineProps {
  actionLabel?: string;
  onAction?: () => void;
}

/** Full-page state used when a ceremony page cannot run in this mode. */
export function SessionNoticePage({ kind, actionLabel = "Go to sign in", onAction }: PageProps) {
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
      <Paper elevation={3} sx={{ width: "100%", maxWidth: 440, p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 600, mb: 1.5 }}>
          {TITLES[kind]}
        </Typography>
        <Typography variant="body1" color="text.secondary" role="status" sx={{ mb: 3 }}>
          {BFF_COPY[kind]}
        </Typography>
        {onAction && (
          <Button
            variant="contained"
            fullWidth
            onClick={onAction}
            sx={{ minHeight: 48, textTransform: "none", fontWeight: 600 }}
          >
            {actionLabel}
          </Button>
        )}
      </Paper>
    </Box>
  );
}
