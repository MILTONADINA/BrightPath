/**
 * Renders one mapped failure outcome (FR-007). Text never comes from the
 * server message; each kind has fixed, plain copy. Refusals use the one
 * generic invitation copy and never say why.
 */
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { formatNumber } from "@/lib/format";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_TARGET_SX } from "./identity-state";
import {
  IdentityConflict,
  IdentityDenied,
  IdentityError,
  IdentityOffline,
  IdentityRequestReference,
  IdentityUnavailable,
} from "./IdentityStates";

interface Props {
  outcome: IdentityOutcome;
  onRetry?: () => void;
  onReload?: () => void;
}

export function IdentityOutcomeMessage({ outcome, onRetry, onReload }: Props) {
  switch (outcome.kind) {
    case "offline":
      return <IdentityOffline />;
    case "denied":
      return <IdentityDenied />;
    case "unavailable":
      return <IdentityUnavailable onRetry={onRetry} />;
    case "conflict":
      return <IdentityConflict onReload={onReload} />;
    case "refused":
      return (
        <Alert severity="error" role="alert" data-testid="identity-refusal">
          {IDENTITY_COPY.invitationRefused}
        </Alert>
      );
    case "quota":
      return (
        <Alert severity="warning" role="alert" data-testid="identity-quota">
          {IDENTITY_COPY.invite.quota}
          {outcome.retryAfterSeconds !== null
            ? ` ${IDENTITY_COPY.invite.quotaRetry} ${formatNumber(outcome.retryAfterSeconds, "und")}.`
            : null}
        </Alert>
      );
    case "not_issued":
      return (
        <Alert severity="warning" role="alert">
          {IDENTITY_COPY.invite.notIssued}
          <IdentityRequestReference requestId={outcome.requestId} />
        </Alert>
      );
    case "reauth":
      return (
        <Alert severity="warning" role="alert">
          {IDENTITY_COPY.reauth}
        </Alert>
      );
    case "invalid":
      return (
        <Alert severity="error" role="alert">
          {IDENTITY_COPY.invalid}
          <IdentityRequestReference requestId={outcome.requestId} />
        </Alert>
      );
    case "indeterminate":
      return (
        <Alert
          severity="warning"
          role="alert"
          data-testid="identity-indeterminate"
          action={
            onRetry ? (
              <Button color="inherit" onClick={onRetry} sx={IDENTITY_TARGET_SX}>
                {IDENTITY_COPY.retry}
              </Button>
            ) : undefined
          }
        >
          {IDENTITY_COPY.indeterminate}
          <IdentityRequestReference requestId={outcome.requestId} />
        </Alert>
      );
    default:
      return <IdentityError requestId={outcome.requestId} onRetry={onRetry} />;
  }
}
