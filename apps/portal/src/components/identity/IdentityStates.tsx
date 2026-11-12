/**
 * Shared feature-21 state components (FR-007): loading skeleton, offline
 * banner, denied, error with request id, conflict, empty, the always-mounted
 * live region, and whole-name rendering. MUI v7 only.
 */
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { visuallyHidden } from "@mui/utils";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_TARGET_SX } from "./identity-state";

export function IdentityLoading({ label = IDENTITY_COPY.loading }: { label?: string }) {
  return (
    <Box aria-busy="true" data-testid="identity-loading">
      <Box component="span" role="status" sx={visuallyHidden}>
        {label}
      </Box>
      <Stack spacing={1.5} aria-hidden="true">
        <Skeleton variant="text" width="40%" height={32} />
        <Skeleton variant="rounded" height={48} />
        <Skeleton variant="rounded" height={48} />
      </Stack>
    </Box>
  );
}

/** Offline banner: nothing is queued, cached or replayed (FR-006). */
export function IdentityOffline() {
  return (
    <Alert severity="warning" role="status" data-testid="identity-offline">
      {IDENTITY_COPY.offline}
    </Alert>
  );
}

export function IdentityDenied({ message = IDENTITY_COPY.denied }: { message?: string }) {
  return (
    <Alert severity="info" role="status" data-testid="identity-denied">
      <AlertTitle>{IDENTITY_COPY.deniedTitle}</AlertTitle>
      {message}
    </Alert>
  );
}

export function IdentityUnavailable({ onRetry }: { onRetry?: () => void }) {
  return (
    <Alert
      severity="info"
      role="status"
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={IDENTITY_TARGET_SX}>
            {IDENTITY_COPY.retry}
          </Button>
        ) : undefined
      }
    >
      {IDENTITY_COPY.unavailable}
    </Alert>
  );
}

export function IdentityRequestReference({ requestId }: { requestId: string | null }) {
  if (!requestId) return null;
  return (
    <Typography variant="body2" component="p" sx={{ mt: 1, overflowWrap: "anywhere" }}>
      {IDENTITY_COPY.requestIdLabel}:{" "}
      <Box component="span" sx={{ fontFamily: "monospace" }} data-testid="identity-request-id">
        {requestId}
      </Box>
    </Typography>
  );
}

export function IdentityError({
  requestId,
  onRetry,
  message = IDENTITY_COPY.error,
}: {
  requestId: string | null;
  onRetry?: () => void;
  message?: string;
}) {
  return (
    <Alert
      severity="error"
      role="alert"
      data-testid="identity-error"
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={IDENTITY_TARGET_SX}>
            {IDENTITY_COPY.retry}
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{IDENTITY_COPY.errorTitle}</AlertTitle>
      {message}
      <IdentityRequestReference requestId={requestId} />
    </Alert>
  );
}

export function IdentityConflict({ onReload }: { onReload?: () => void }) {
  return (
    <Alert
      severity="warning"
      role="alert"
      data-testid="identity-conflict"
      action={
        onReload ? (
          <Button color="inherit" onClick={onReload} sx={IDENTITY_TARGET_SX}>
            {IDENTITY_COPY.reload}
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{IDENTITY_COPY.conflictTitle}</AlertTitle>
      {IDENTITY_COPY.conflict}
    </Alert>
  );
}

export function IdentityEmpty({ message }: { message: string }) {
  return (
    <Box
      data-testid="identity-empty"
      sx={{ py: 4, px: 2, textAlign: "center", border: 1, borderColor: "divider", borderRadius: 1 }}
    >
      <Typography component="p">{message}</Typography>
    </Box>
  );
}

/**
 * Always-mounted polite live region: callers change its text, so screen
 * readers announce status and refusal messages without moving focus.
 */
export function IdentityLiveRegion({
  message,
  id,
  tone,
}: {
  message: string;
  id?: string;
  tone?: "error" | "warning" | "info" | "success";
}) {
  return (
    <Box id={id} role="status" aria-live="polite" aria-atomic="true" data-testid="identity-live-region">
      {message && tone ? (
        <Alert severity={tone} role="none">
          {message}
        </Alert>
      ) : message ? (
        <Typography component="p">{message}</Typography>
      ) : null}
    </Box>
  );
}

/**
 * A person's name, rendered whole in any script and length: never split into
 * first/last, never truncated, direction taken from the text itself.
 */
export function IdentityPersonName({ name, fallback }: { name?: string | null; fallback: string }) {
  const value = name && name.trim() !== "" ? name : null;
  return (
    <Box
      component="span"
      dir="auto"
      data-testid="identity-person-name"
      sx={{ overflowWrap: "anywhere", wordBreak: "normal", whiteSpace: "normal" }}
    >
      {value ?? fallback}
    </Box>
  );
}
