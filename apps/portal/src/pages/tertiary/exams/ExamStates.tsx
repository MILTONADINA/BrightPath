/**
 * Shared loading / empty / error / denied / offline states for the feature 87
 * staff exam screens (Screen Requirements, "Loading / empty / error / denied /
 * offline"). Status is always text plus icon, never colour alone.
 */
import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import EventBusyIcon from "@mui/icons-material/EventBusy";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import WifiIcon from "@mui/icons-material/Wifi";
import { classifyExamError } from "@/lib/api/tertiary-exams-core";
import { ERROR_COPY, UNCONFIRMED_SAVE_COPY, isUnconfirmedExamSave } from "./ExamStates.helpers";

export function ExamSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Stack spacing={1} aria-busy="true" aria-label="Loading exam information" role="status">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} variant="rounded" height={48} />
      ))}
    </Stack>
  );
}

export function ExamEmpty({ message = "No exams in this period" }: { message?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }} role="status">
      <EventBusyIcon aria-hidden sx={{ fontSize: 40, color: "text.secondary" }} />
      <Typography variant="body1" sx={{ mt: 1 }}>
        {message}
      </Typography>
    </Paper>
  );
}

/**
 * Non-disclosing denied page. It never says whether the record exists, which
 * capability is missing or who holds it (404/403 opacity).
 */
export function ExamDenied() {
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }} role="alert">
      <LockOutlinedIcon aria-hidden sx={{ fontSize: 40, color: "text.secondary" }} />
      <Typography variant="h6" component="p" sx={{ mt: 1 }}>
        You cannot use this page
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        Your account does not have access to this exam task. Ask your exam office if you think
        you need it.
      </Typography>
    </Paper>
  );
}

/** These screens are connected-only: no exam view here is an approved cached view. */
export function ExamOnlineOnlyNotice() {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  return (
    <Alert
      severity={offline ? "warning" : "info"}
      icon={offline ? <CloudOffIcon /> : <WifiIcon />}
      sx={{ mb: 2 }}
      role="status"
    >
      {offline
        ? "You are offline. Exam information is shown only while connected. Reconnect to continue."
        : "Online only. Exam information is not saved on this device."}
    </Alert>
  );
}

/** Typed error banner with the correlation id support can trace; `save` marks a failed write. */
export function ExamError({ error, onRetry, save = false }: { error: unknown; onRetry?: () => void; save?: boolean }) {
  const info = classifyExamError(error);
  if (info.kind === "denied") return <ExamDenied />;
  const copy = save && isUnconfirmedExamSave(error, info.code) ? UNCONFIRMED_SAVE_COPY : ERROR_COPY[info.kind];
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 48 }}>
            Try again
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{copy.title}</AlertTitle>
      {copy.body}
      {info.correlationId ? (
        <Typography variant="caption" component="p" sx={{ mt: 1 }}>
          Support reference: {info.correlationId}
        </Typography>
      ) : null}
    </Alert>
  );
}

/** Wraps a query result in the shared states. */
export function ExamQueryState({
  isLoading,
  error,
  onRetry,
  isEmpty,
  emptyMessage,
  children,
}: {
  isLoading: boolean;
  error: unknown;
  onRetry?: () => void;
  isEmpty?: boolean;
  emptyMessage?: string;
  children: ReactNode;
}) {
  if (isLoading) return <ExamSkeleton />;
  if (error) return <ExamError error={error} onRetry={onRetry} />;
  if (isEmpty) return <ExamEmpty message={emptyMessage} />;
  return <Box>{children}</Box>;
}

/** Inline result of a mutation, announced to screen readers. */
export function ExamMutationResult({ error, success }: { error: unknown; success?: string | null }) {
  return (
    <Box aria-live="polite" sx={{ mt: 1 }}>
      {error ? <ExamError error={error} save /> : null}
      {!error && success ? (
        <Alert severity="success" role="status">
          {success}
        </Alert>
      ) : null}
    </Box>
  );
}
