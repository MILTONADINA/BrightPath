/**
 * Receipt honesty for the staff payment record (PREFLIGHT G5.2): a payment is
 * "recorded" only after the server's 2xx. A request that got no answer (network
 * drop) or a 5xx may or may not have been recorded; it is "not confirmed", and
 * the retry carries the same payment reference so it cannot record twice. A 4xx
 * refusal recorded nothing. What was typed lives only on this page.
 */
import Alert from "@mui/material/Alert";
import type { PaymentCommitPhase } from "./record-payment-outcome";

export function PaymentCommitNotices({ phase }: { phase: PaymentCommitPhase }) {
  return (
    <>
      {phase === "sending" && (
        <Alert severity="info" data-testid="payment-pending">
          Sending payment. Not recorded until the server confirms it.
        </Alert>
      )}
      {phase === "unconfirmed" && (
        <Alert severity="warning" data-testid="payment-unconfirmed">
          Not confirmed yet: this payment may or may not have been recorded. Record Payment again sends the same
          payment with the same reference, so it cannot be recorded twice; the invoice's payment history shows what
          the server holds.
        </Alert>
      )}
      {phase !== "sending" && (
        <Alert severity="info" variant="outlined" data-testid="payment-unsaved-notice">
          Not recorded yet: what you typed here is only on this page. Closing or reloading this tab, or losing this
          device, loses it.
        </Alert>
      )}
    </>
  );
}
