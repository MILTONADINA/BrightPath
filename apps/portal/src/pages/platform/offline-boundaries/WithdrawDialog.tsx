import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";

interface Props {
  open: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function WithdrawDialog({ open, busy, onCancel, onConfirm }: Props) {
  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>Withdraw this version?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          New offline work stops at once. Work already queued on devices is kept for a person to review.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} onClick={onCancel}>
          Cancel
        </Button>
        <Button color="error" variant="contained" sx={{ minHeight: 48 }} disabled={busy} onClick={onConfirm}>
          Withdraw now
        </Button>
      </DialogActions>
    </Dialog>
  );
}
