import { useCallback, useEffect, useState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import {
  approvePaymentReversal,
  listPendingPaymentReversals,
  rejectPaymentReversal,
  type PendingPaymentReversal,
  type PendingPaymentReversalPage,
} from '@/lib/api/financial/payment-reversals';

const PAGE_SIZE = 25;
const MAX_REASON_LENGTH = 500;

/** A row's invoice currency differs from the reversal currency; the backend refuses it. */
function currencyMismatch(row: PendingPaymentReversal): boolean {
  return (
    row.invoice_currency !== null &&
    row.invoice_currency.toUpperCase() !== row.currency.toUpperCase()
  );
}

/**
 * Approver side of BP-PAYMENT-REVERSAL-001: the requests this user may decide in
 * their school, oldest first. Each amount is shown in its own currency beside
 * the invoice currency. Totals are never summed across currencies, so the page
 * shows only counts. Rejecting needs a reason; approving applies the reversal.
 */
export function PaymentReversalApprovals() {
  const [page, setPage] = useState<PendingPaymentReversalPage | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<PendingPaymentReversal | null>(
    null,
  );
  const [reason, setReason] = useState('');

  const load = useCallback(async (nextOffset: number) => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPendingPaymentReversals({
        limit: PAGE_SIZE,
        offset: nextOffset,
      });
      setPage(result);
      setOffset(nextOffset);
    } catch {
      setError('Pending reversal requests could not be loaded. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(0);
  }, [load]);

  /** Reload the current page; step back one page if a decision emptied it. */
  async function refreshAfterDecision() {
    const target = page && page.items.length <= 1 && offset > 0
      ? Math.max(0, offset - PAGE_SIZE)
      : offset;
    await load(target);
  }

  async function handleApprove(row: PendingPaymentReversal) {
    setBusyId(row.id);
    setError(null);
    try {
      await approvePaymentReversal(row.id);
      await refreshAfterDecision();
    } catch {
      setError(
        'The reversal could not be approved. It may have changed; refresh and check again.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject() {
    if (!rejecting) return;
    const target = rejecting;
    setBusyId(target.id);
    setError(null);
    try {
      await rejectPaymentReversal(target.id, reason.trim());
      setRejecting(null);
      setReason('');
      await refreshAfterDecision();
    } catch {
      setError(
        'The reversal could not be rejected. It may have changed; refresh and check again.',
      );
    } finally {
      setBusyId(null);
    }
  }

  const trimmedReason = reason.trim();
  const canReject =
    trimmedReason.length > 0 &&
    trimmedReason.length <= MAX_REASON_LENGTH &&
    busyId === null;
  const total = page?.total ?? 0;
  const first = page && page.items.length > 0 ? offset + 1 : 0;
  const last = page ? offset + page.items.length : 0;

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Payment reversal approvals
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Requests prepared by someone else in your school. Each amount is shown
        in its own currency. Totals are not combined across currencies.
      </Typography>
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Paper variant="outlined">
        <Table size="small" aria-label="Pending payment reversals">
          <TableHead>
            <TableRow>
              <TableCell>Requested</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell>Invoice currency</TableCell>
              <TableCell>Method</TableCell>
              <TableCell>Reason</TableCell>
              <TableCell align="right">Decision</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {page?.items.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{new Date(row.created_at).toLocaleDateString()}</TableCell>
                <TableCell>
                  {row.amount} {row.currency}
                </TableCell>
                <TableCell>
                  {row.invoice_currency ?? 'Unknown'}
                  {currencyMismatch(row) ? (
                    <Chip
                      size="small"
                      color="warning"
                      label="Currency mismatch"
                      sx={{ ml: 1 }}
                    />
                  ) : null}
                </TableCell>
                <TableCell>{row.payment_method}</TableCell>
                <TableCell>{row.reason}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button
                      size="small"
                      variant="contained"
                      disabled={busyId !== null || currencyMismatch(row)}
                      onClick={() => {
                        void handleApprove(row);
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      disabled={busyId !== null}
                      onClick={() => {
                        setReason('');
                        setRejecting(row);
                      }}
                    >
                      Reject
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {page && page.items.length === 0 && !loading ? (
          <Box sx={{ p: 2 }}>
            <Typography variant="body2">
              No reversal requests are waiting for your decision.
            </Typography>
          </Box>
        ) : null}
      </Paper>
      <Stack direction="row" spacing={2} alignItems="center">
        <Typography variant="body2" aria-live="polite">
          {total === 0 ? '0 requests' : `${first}–${last} of ${total} requests`}
        </Typography>
        <Button
          size="small"
          disabled={loading || offset === 0}
          onClick={() => {
            void load(Math.max(0, offset - PAGE_SIZE));
          }}
        >
          Previous
        </Button>
        <Button
          size="small"
          disabled={loading || !page || last >= total}
          onClick={() => {
            void load(offset + PAGE_SIZE);
          }}
        >
          Next
        </Button>
      </Stack>
      <Dialog
        open={rejecting !== null}
        onClose={() => {
          if (busyId === null) setRejecting(null);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Reject reversal request</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {rejecting
              ? `Reject the request to reverse ${rejecting.amount} ${rejecting.currency}. The invoice is not changed.`
              : ''}
          </DialogContentText>
          <TextField
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            multiline
            minRows={2}
            fullWidth
            required
            disabled={busyId !== null}
            error={reason.length > MAX_REASON_LENGTH}
            helperText={`${reason.length}/${MAX_REASON_LENGTH}`}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setRejecting(null)}
            disabled={busyId !== null}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              void handleReject();
            }}
            disabled={!canReject}
          >
            Reject request
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
