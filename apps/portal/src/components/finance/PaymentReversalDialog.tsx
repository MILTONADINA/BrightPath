import { useRef, useState } from 'react';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';

import {
  requestPaymentReversal,
  type PaymentReversal,
} from '@/lib/api/financial/payment-reversals';

const MAX_REASON_LENGTH = 500;

function newOperationToken(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export interface PaymentReversalDialogProps {
  paymentId: string;
  amount: string;
  currency: string;
  open: boolean;
  onClose: () => void;
}

/**
 * Preparer side of BP-PAYMENT-REVERSAL-001: asks for a reversal of one manual
 * payment. The request is not applied here; a different finance approver
 * decides it on the backend. The idempotency token is reused on retry of the
 * same reason, and replaced whenever the reason changes, so a lost response
 * cannot create a second request.
 */
export function PaymentReversalDialog({
  paymentId,
  amount,
  currency,
  open,
  onClose,
}: PaymentReversalDialogProps) {
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requested, setRequested] = useState<PaymentReversal | null>(null);
  const operationToken = useRef(newOperationToken());

  const trimmed = reason.trim();
  const canSubmit =
    trimmed.length > 0 &&
    trimmed.length <= MAX_REASON_LENGTH &&
    !pending &&
    requested === null;

  function handleReasonChange(value: string) {
    setReason(value);
    operationToken.current = newOperationToken();
  }

  function handleClose() {
    if (pending) return;
    setReason('');
    setError(null);
    setRequested(null);
    operationToken.current = newOperationToken();
    onClose();
  }

  async function handleSubmit() {
    setPending(true);
    setError(null);
    try {
      setRequested(
        await requestPaymentReversal(paymentId, trimmed, operationToken.current),
      );
    } catch {
      setError(
        'The reversal could not be requested. Check the reason and try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>Request payment reversal</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          Reverse {amount} {currency} from this payment. A finance approver who
          did not prepare the request must approve it before the invoice
          balance changes.
        </DialogContentText>
        {requested ? (
          <Alert severity="success">
            Reversal requested. Status: {requested.status}.
          </Alert>
        ) : (
          <TextField
            label="Reason"
            value={reason}
            onChange={(event) => handleReasonChange(event.target.value)}
            multiline
            minRows={2}
            fullWidth
            required
            disabled={pending}
            error={reason.length > MAX_REASON_LENGTH}
            helperText={`${reason.length}/${MAX_REASON_LENGTH}. For example: cheque returned unpaid by the bank.`}
          />
        )}
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={pending}>
          {requested ? 'Close' : 'Cancel'}
        </Button>
        {requested ? null : (
          <Button
            variant="contained"
            onClick={() => {
              void handleSubmit();
            }}
            disabled={!canSubmit}
          >
            Request reversal
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
