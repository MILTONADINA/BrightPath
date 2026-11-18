import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import {
  STALE_BASE_CODES,
  versionsErrorMessage,
  type AudienceMaterialization,
  type VersionsError,
} from "./versionsApi";

const AUDIENCE_STATUS_LABEL: Record<string, string> = {
  NOT_MATERIALIZED: "Recipients not yet resolved",
  PARTIAL: "Recipients partly resolved",
  COMPLETE: "Recipients resolved",
};

/**
 * Shows the server estimate apart from committed and excluded recipients
 * (FR-001: a partially materialized audience must never read as delivered).
 * "Committed" means a recipient/channel operation exists, not that it was read.
 */
export function AudienceSummary({ audience }: { audience: AudienceMaterialization }) {
  return (
    <Box
      component="dl"
      aria-label="Audience"
      sx={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 0.5, m: 0 }}
    >
      <Typography component="dt" variant="body2" color="text.secondary">
        Status
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        <Chip
          size="small"
          variant="outlined"
          label={AUDIENCE_STATUS_LABEL[audience.status] ?? audience.status}
        />
      </Typography>
      <Typography component="dt" variant="body2" color="text.secondary">
        Estimated
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        {audience.estimated === null ? "Not yet estimated" : `${audience.estimated} (estimate)`}
      </Typography>
      <Typography component="dt" variant="body2" color="text.secondary">
        Committed
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        {audience.committed}
      </Typography>
      <Typography component="dt" variant="body2" color="text.secondary">
        Excluded by policy
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        {audience.excluded}
      </Typography>
    </Box>
  );
}

/** Error with its stable code shown, so a stale base is never mistaken for a generic failure. */
export function VersionsErrorAlert({ error }: { error: VersionsError | null }) {
  if (!error) return null;
  const stale = error.code !== null && STALE_BASE_CODES.has(error.code);
  return (
    <Alert severity={stale ? "warning" : "error"} role="alert" sx={{ mt: 2 }}>
      {stale && <AlertTitle>Out of date: someone changed this first</AlertTitle>}
      {versionsErrorMessage(error)}
      {error.code && (
        <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
          Error code: {error.code}
        </Typography>
      )}
    </Alert>
  );
}

export function formatTime(value: string | null): string {
  if (!value) return "None";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
