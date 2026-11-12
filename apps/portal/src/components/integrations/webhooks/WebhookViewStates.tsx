/**
 * Feature 76 view states (Screen Requirements): loading skeleton, empty,
 * error with correlation id, denied, offline banner, and the confirmation
 * dialog used before rotate and revoke.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { WebhookErrorInfo } from './webhook-view-helpers';

export function WebhooksLoading() {
  return (
    <Box aria-busy="true" aria-label="Loading webhooks" data-testid="webhooks-loading">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} variant="rectangular" height={48} sx={{ mb: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}

export function WebhooksEmpty() {
  return (
    <Box sx={{ py: 4, textAlign: 'center' }}>
      <Typography>No webhooks configured</Typography>
    </Box>
  );
}

export function WebhooksError({ info, onRetry }: { info: WebhookErrorInfo; onRetry?: () => void }) {
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        ) : undefined
      }
    >
      {info.message}
      {info.correlationId && (
        <Typography variant="body2" component="span" sx={{ display: 'block', mt: 0.5 }}>
          Reference: {info.correlationId}
        </Typography>
      )}
    </Alert>
  );
}

/** Shown on a disabled-operation or not-admitted code; never names the reason. */
export function WebhooksDenied() {
  return (
    <Alert severity="info" data-testid="webhooks-denied">
      <AlertTitle>Webhooks are not available</AlertTitle>
      Webhooks are not available for this school. Contact your platform administrator if you
      need them.
    </Alert>
  );
}

export function WebhooksOfflineBanner() {
  return (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      You are offline. Webhook settings need a connection, so the controls are disabled.
    </Alert>
  );
}

export interface WebhookConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function WebhookConfirmDialog(props: WebhookConfirmDialogProps) {
  const { open, title, body, confirmLabel, danger, pending, onCancel, onConfirm } = props;
  return (
    <Dialog open={open} onClose={pending ? undefined : onCancel} aria-labelledby="webhook-confirm-title">
      <DialogTitle id="webhook-confirm-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{body}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={pending} autoFocus>
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
          disabled={pending}
          variant="contained"
          color={danger ? 'error' : 'primary'}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
