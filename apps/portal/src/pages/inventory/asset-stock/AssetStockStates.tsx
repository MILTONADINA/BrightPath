import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { errorCode } from "@/lib/api/assetStockModel";

/**
 * Shared UX states for the feature 59 asset/stock pages (UX_SPEC states:
 * loading skeleton, empty, error with retry, denied, unknown valuation and the
 * online-only banner). The page branches on the backend error `code`, never on
 * the HTTP status.
 */

export type DeniedKind = "class" | "grant" | "notFound";

/** Maps a backend error to the state the page shows, or null for a generic error. */
export function deniedKind(error: unknown): DeniedKind | null {
  const code = errorCode(error);
  if (code === "ASSET.CLASS.NOT_ENABLED") return "class";
  if (
    code === "AUTH.ROLE.INSUFFICIENT" ||
    code === "ASSET.SCOPE.LEAF_GRANT_REQUIRED" ||
    code === "RELEASE_AUTHORITY_UNAVAILABLE"
  ) {
    return "grant";
  }
  if (
    code === "ASSET.REGISTER.NOT_FOUND" ||
    code === "STOCK.ITEM.NOT_FOUND" ||
    code === "ASSET.CUSTODY.HANDOVER_NOT_FOUND"
  ) {
    return "notFound";
  }
  return null;
}

export function OnlineOnlyBanner() {
  return (
    <Alert severity="info" variant="outlined" sx={{ mb: 2 }} role="note">
      This page works online only. Nothing is saved on this device; changes are
      sent to the school record when you submit.
    </Alert>
  );
}

export function LoadingRows({ rows = 5, label }: { rows?: number; label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={36} sx={{ mb: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <Box sx={{ py: 6, textAlign: "center" }} role="status">
      <Typography color="text.secondary">{message}</Typography>
    </Box>
  );
}

const DENIED_TEXT: Record<DeniedKind, string> = {
  class: "This class is not enabled for your school.",
  grant: "You do not have access to this at your school yet. Ask your administrator for a school-level grant.",
  notFound: "We could not find this record at your school.",
};

export function DeniedState({ kind }: { kind: DeniedKind }) {
  return (
    <Alert severity="warning" sx={{ my: 2 }} role="alert">
      {DENIED_TEXT[kind]}
    </Alert>
  );
}

export function ErrorWithRetry({ onRetry, what }: { onRetry: () => void; what: string }) {
  return (
    <Alert
      severity="error"
      sx={{ my: 2 }}
      role="alert"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      We could not load {what}. Check your connection and try again.
    </Alert>
  );
}

/** Error-state switch: a typed denial, else a retryable error. */
export function QueryError({ error, onRetry, what }: { error: unknown; onRetry: () => void; what: string }) {
  const kind = deniedKind(error);
  return kind ? <DeniedState kind={kind} /> : <ErrorWithRetry onRetry={onRetry} what={what} />;
}

/** A missing valuation is "unknown", never zero (INV-TRUTH-012). */
export function UnknownValuation() {
  return (
    <Chip
      size="small"
      variant="outlined"
      color="warning"
      label="Unknown - policy missing"
      aria-label="Valuation unknown: no approved accounting policy applies"
    />
  );
}

/** A quantity with its unit, read as one phrase by screen readers. */
export function Quantity({ value, unit }: { value: string; unit: string }) {
  const text = `${value} ${unit}`.trim();
  return <span aria-label={text}>{text}</span>;
}

const STATE_COLOR: Record<string, "default" | "success" | "warning" | "error" | "info"> = {
  IN_USE: "success",
  AVAILABLE: "success",
  MAINTENANCE: "warning",
  MISSING: "error",
  DISPOSED: "default",
  RETIRED: "default",
};

export function StateChip({ state }: { state: string }) {
  return <Chip size="small" label={state.replace(/_/g, " ")} color={STATE_COLOR[state] ?? "info"} />;
}
