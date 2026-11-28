/**
 * Feature 42 shared ceremony layout and state alert (MUI v7 only).
 * Throttle, error and unavailable states are announced (role="alert");
 * informational states use role="status".
 */
import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { ceremonyFailureCopy, type CeremonyFailure } from "@/lib/web-session/bff-ceremonies-client";

interface ShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function CeremonyShell({ title, subtitle, children }: ShellProps) {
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
      <Paper elevation={3} sx={{ width: "100%", maxWidth: 480, p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 600, mb: subtitle ? 1 : 2.5 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            {subtitle}
          </Typography>
        )}
        {children}
      </Paper>
    </Box>
  );
}

const WARNING: ReadonlySet<CeremonyFailure> = new Set(["throttled", "offline", "reauth", "degraded", "disabled"]);

interface AlertProps {
  failure: CeremonyFailure | null;
  /** Override copy (for example a local validation message). */
  message?: string | null;
}

export function CeremonyAlert({ failure, message }: AlertProps) {
  if (!failure && !message) return null;
  const text = message ?? (failure ? ceremonyFailureCopy(failure) : "");
  const severity = failure && WARNING.has(failure) ? "warning" : "error";
  return (
    <Alert severity={severity} role="alert" aria-live="assertive" sx={{ mb: 2 }}>
      {text}
    </Alert>
  );
}

// StepUpDialog.tsx (outside this change's lane) still imports the button style from
// here; new code imports it from ./CeremonyShell.helpers.
export { CEREMONY_BUTTON_SX } from "./CeremonyShell.helpers";
