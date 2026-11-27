import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import type { ScheduleText } from "./jobSchedules.strings";

export interface DisableConfirmDialogProps {
  open: boolean;
  policyKey: string;
  busy: boolean;
  text: ScheduleText;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export function DisableConfirmDialog({ open, policyKey, busy, text, onCancel, onConfirm }: DisableConfirmDialogProps) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  const valid = reason.trim().length >= 1 && reason.length <= 500;

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onCancel}
      aria-labelledby="job-schedule-disable-title"
      aria-describedby="job-schedule-disable-body"
      slotProps={{ transition: { timeout: 0 } }}
    >
      <DialogTitle id="job-schedule-disable-title">{text("disableTitle", { policy: policyKey })}</DialogTitle>
      <DialogContent>
        <DialogContentText id="job-schedule-disable-body">{text("disableBody")}</DialogContentText>
        <TextField
          sx={{ marginBlockStart: 2 }}
          fullWidth
          required
          multiline
          minRows={2}
          label={text("fieldReason")}
          helperText={text("reasonHint")}
          value={reason}
          inputProps={{ maxLength: 500 }}
          onChange={(e) => setReason(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>
          {text("cancel")}
        </Button>
        <Button color="error" variant="contained" disabled={!valid || busy} onClick={() => onConfirm(reason.trim())}>
          {text("disableConfirm")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
