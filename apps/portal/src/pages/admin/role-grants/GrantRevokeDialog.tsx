import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';

export function GrantRevokeDialog({
  open,
  grantId,
  reason,
  onReasonChange,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  grantId: string;
  reason: string;
  onReasonChange: (reason: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} aria-labelledby="revoke-title">
      <DialogTitle id="revoke-title">Remove this access?</DialogTitle>
      <DialogContent>
        <Typography>
          Grant {grantId.trim()} will stop authorizing access at the next protected boundary. This
          does not delete the staff member or their other grants. The server checks your authority
          and the grant’s school.
        </Typography>
        <TextField
          label="Reason (optional)"
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        <Typography>
          Reason: {reason || 'No reason provided'}. Password and TOTP verification is required.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={onCancel}>
          Cancel
        </Button>
        <Button color="error" onClick={onConfirm}>
          Confirm revocation
        </Button>
      </DialogActions>
    </Dialog>
  );
}
