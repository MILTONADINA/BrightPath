/**
 * Feature 65 shared states: skeleton rows, a neutral denied state (no existence leak),
 * a typed error alert, a focused error summary and the online-only offline banner.
 */
import { useEffect, useRef } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { labelFailingInput, type LmsModelError } from "@/lib/api/lmsAssignmentModel-errors";

export const TOUCH_TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

export function LmsSkeletonRows({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <Box role="status" aria-live="polite" aria-label={label} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={48} />
      ))}
    </Box>
  );
}

/** The same neutral text for a missing capability, a disabled operation and a not-found. */
export function LmsDeniedState() {
  return (
    <Box role="status" sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>
      <Typography component="p">This area is not available</Typography>
    </Box>
  );
}

export function LmsErrorAlert({ error }: { error: LmsModelError }) {
  if (error.kind === "denied") return <LmsDeniedState />;
  return (
    <Alert severity="error" role="alert">
      {error.message}
    </Alert>
  );
}

/**
 * The error summary is focused when a submit fails, so keyboard and screen-reader users
 * land on it. Failing policy inputs are listed as text.
 */
export function LmsErrorSummary({ error, title = "The action could not be completed" }: { error: LmsModelError | null; title?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  if (!error) return null;
  if (error.kind === "denied") return <LmsDeniedState />;
  return (
    <Alert severity="error" ref={ref} tabIndex={-1} role="alert" aria-labelledby="lms-error-summary-title">
      <AlertTitle id="lms-error-summary-title">{title}</AlertTitle>
      <Typography component="p" variant="body2">
        {error.message}
      </Typography>
      {error.failingInputs.length > 0 && (
        <Box component="ul" aria-label="Failing policy inputs" sx={{ m: 0, mt: 1, pl: 3 }}>
          {error.failingInputs.map((f) => (
            <li key={`${f.input}:${f.reason}`}>{labelFailingInput(f)}</li>
          ))}
        </Box>
      )}
    </Alert>
  );
}

/** LB-18: the first-school portal is online-only; nothing is saved locally. */
export function LmsOnlineOnlyBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <Alert severity="warning" role="status">
      <AlertTitle>You are offline</AlertTitle>
      This page works online only. Nothing is saved on this device, and unsaved text is lost if you leave or reload.
    </Alert>
  );
}
