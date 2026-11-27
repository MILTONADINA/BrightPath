/**
 * Shared loading / empty / error / denied states for the feature-08 pages
 * (US-08.1, US-08.4, US-08.5). Every state is announced in text, never by
 * colour alone, and the retry control is a real button (keyboard reachable).
 */
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import type { CohortErrorKind } from "@/hooks/cohort-profiles/cohort-profiles-api";

export function CohortLoading({ label }: { label: string }) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{ display: "flex", alignItems: "center", gap: 2, py: 6, justifyContent: "center" }}
    >
      <CircularProgress size={28} aria-hidden="true" />
      <Typography>{label}</Typography>
    </Box>
  );
}

export function CohortEmpty({ title, message }: { title: string; message: string }) {
  return (
    <Alert severity="info" role="status">
      <AlertTitle>{title}</AlertTitle>
      {message}
    </Alert>
  );
}

const ERROR_COPY: Record<CohortErrorKind, { title: string; message: string }> = {
  denied: {
    title: "Access denied",
    message: "Your account is not granted this view. Ask a platform owner if you need it.",
  },
  not_found: {
    title: "Not found",
    message: "No approved record exists for this request.",
  },
  unavailable: {
    title: "Temporarily unavailable",
    message: "The service cannot answer right now. Nothing is shown as healthy or available.",
  },
  error: {
    title: "Could not load",
    message: "The request failed. Nothing is shown as healthy or available.",
  },
};

export function CohortError({
  kind,
  onRetry,
}: {
  kind: CohortErrorKind;
  onRetry?: () => void;
}) {
  const copy = ERROR_COPY[kind];
  const severity = kind === "denied" ? "warning" : "error";
  return (
    <Alert
      severity={severity}
      role="alert"
      action={
        onRetry && kind !== "denied" ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{copy.title}</AlertTitle>
      {copy.message}
    </Alert>
  );
}

/** Online-only notice: the draft profile has no offline mode for these views. */
export function OnlineOnlyNotice({ offline }: { offline: boolean }) {
  return (
    <Alert severity={offline ? "warning" : "info"} role="note">
      {offline
        ? "You are offline. This view is online-only; nothing is cached or shown from a previous visit."
        : "This view is online-only. It is not available offline."}
    </Alert>
  );
}
