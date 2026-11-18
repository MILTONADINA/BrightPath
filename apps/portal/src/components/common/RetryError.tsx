import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { isIndeterminateOutcome, type ErrorOutcome } from "@brightpath/shared/api";
import { ErrorEnvelopeAlert, type ErrorEnvelopeActions } from "./ErrorEnvelopeAlert";
import { isApiError, wrapError } from "@/lib/errors/ApiError";
import { isHttpFailureLike } from "@/lib/errors/error-envelope-mapping";

interface RetryErrorProps {
  /**
   * Error to display: a message string (legacy), or the failure itself. An
   * ApiError (or Axios failure) carrying a decoded registry envelope renders
   * the typed safe action and support reference (Feature 25 US-25.1).
   */
  error: string | Error;
  /** Callback invoked when the user clicks Retry */
  onRetry: () => void;
  /**
   * Optional underlying failure when `error` is a context message; its
   * decoded envelope drives the alert while the message stays as context.
   */
  cause?: unknown;
  /** Extra transition handlers (e.g. sign_in_again) passed to the alert. */
  actions?: ErrorEnvelopeActions;
}

function envelopeOf(value: unknown): ErrorOutcome | null {
  if (isApiError(value)) return value.envelope;
  if (isHttpFailureLike(value)) return wrapError(value).envelope;
  return null;
}

/**
 * Standardised error banner with a retry action.
 *
 * Usage:
 *   <RetryError error={error.message} onRetry={refetch} />
 *   <RetryError error={error} onRetry={refetch} />            // typed envelope
 *   <RetryError error="Totals could not be loaded." cause={error} onRetry={refetch} />
 *
 * With a decoded envelope, the alert's action comes from the server-stamped
 * client transition (FR-001). A refetch is a safe read, so it backs the
 * retry_later action and the check-result actions of an indeterminate
 * outcome; the plain Retry button stays for every other transition except
 * an indeterminate one (never a second "try again" of an effect - FR-008).
 */
export function RetryError({ error, onRetry, cause, actions }: RetryErrorProps) {
  const outcome = envelopeOf(error) ?? envelopeOf(cause);

  if (outcome) {
    const handlers: ErrorEnvelopeActions = {
      retry_later: () => onRetry(),
      check_result: () => onRetry(),
      provider_wait_and_check_status: () => onRetry(),
      ...actions,
    };
    const showRetry = !handlers[outcome.transition] && !isIndeterminateOutcome(outcome);
    return (
      <Box sx={{ my: 2 }}>
        {typeof error === "string" && error ? (
          <Typography variant="body2" sx={{ mb: 1 }}>
            {error}
          </Typography>
        ) : null}
        <ErrorEnvelopeAlert error={outcome} actions={handlers} />
        {showRetry ? (
          <Button
            variant="outlined"
            size="small"
            onClick={onRetry}
            sx={{ minHeight: 44, minWidth: 44 }}
          >
            Retry
          </Button>
        ) : null}
      </Box>
    );
  }

  return (
    <Alert
      severity="error"
      sx={{ my: 2 }}
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      {typeof error === "string" ? error : error.message}
    </Alert>
  );
}
