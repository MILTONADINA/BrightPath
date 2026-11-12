import Alert from "@mui/material/Alert";
import Typography from "@mui/material/Typography";

/**
 * Maintenance chain for one asset. Work orders do not yet link to an asset in
 * the backend (no asset-scoped maintenance read exists), so this tab states
 * that honestly instead of guessing. Completion itself is the inspected
 * POST /maintenance/work-orders/:id/completion flow (US-59.3): a repair is never
 * shown as complete without an independent acceptance.
 */
export function MaintenanceTab() {
  return (
    <Alert severity="info" role="status">
      <Typography variant="body2">
        The maintenance history for a single asset is not available yet. Work orders are managed
        on the Maintenance page; a repair counts as complete only after an independent inspection
        accepts it, and until then the asset stays out of service.
      </Typography>
    </Alert>
  );
}
