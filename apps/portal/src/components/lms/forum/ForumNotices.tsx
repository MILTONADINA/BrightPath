/**
 * Shared forum notices: the online-only notice (release 1, LB-18) and the
 * neutral denied state, which never confirms that a record exists.
 */
import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export function OnlineOnlyNotice() {
  return (
    <Alert severity="info" data-testid="forum-online-only">
      Forums work online only. Unsaved drafts are lost if you leave this page or lose your
      connection.
    </Alert>
  );
}

export interface ForumDeniedProps {
  onBack?: () => void;
}

/** Same text for "not found" and "not permitted": no existence leak. */
export function ForumDenied({ onBack }: ForumDeniedProps) {
  return (
    <Box role="status" data-testid="forum-denied" sx={{ textAlign: "center", py: 6 }}>
      <Typography component="h2" variant="h6" sx={{ mb: 1 }}>
        This item is not available
      </Typography>
      <Typography variant="body2" color="text.secondary">
        It may not exist, or you may not have access to it.
      </Typography>
      {onBack && (
        <Button sx={{ mt: 2 }} variant="outlined" onClick={onBack}>
          Back to forums
        </Button>
      )}
    </Box>
  );
}

export interface ForumReasonDialogProps {
  open: boolean;
  title: string;
  confirmLabel: string;
  description?: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

/** Every attributable transition records a reason; this dialog collects it. */
export function ForumReasonDialog({
  open,
  title,
  confirmLabel,
  description,
  pending,
  error,
  onConfirm,
  onClose,
}: ForumReasonDialogProps) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (!open) setReason("");
  }, [open]);
  const trimmed = reason.trim();
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Dialog open={open} onClose={close} aria-labelledby="forum-reason-title" fullWidth maxWidth="sm">
      <DialogTitle id="forum-reason-title">{title}</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
        {description && (
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        )}
        <TextField
          label="Reason"
          required
          multiline
          minRows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!trimmed || pending}
          onClick={() => onConfirm(trimmed)}
        >
          {pending ? "Saving…" : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
