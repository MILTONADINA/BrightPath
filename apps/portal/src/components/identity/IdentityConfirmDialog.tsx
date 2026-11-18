/**
 * Accessible MUI confirm dialog for feature-21 actions (FR-007): labelled by
 * its title, described by its body, focus trapped while open and returned to
 * the trigger on close (MUI restores focus; callers move focus themselves when
 * the trigger no longer exists), Escape cancels, 48 px targets.
 */
import { useId, type ReactNode } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { IDENTITY_TARGET_SX } from "./identity-state";

interface IdentityConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  destructive?: boolean;
  confirmDisabled?: boolean;
  /** Set when the trigger will no longer exist; the caller moves focus in `onExited`. */
  disableRestoreFocus?: boolean;
  onExited?: () => void;
  children?: ReactNode;
}

export function IdentityConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  destructive = false,
  confirmDisabled = false,
  disableRestoreFocus = false,
  onExited,
  children,
}: IdentityConfirmDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onCancel}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      fullWidth
      maxWidth="xs"
      disableRestoreFocus={disableRestoreFocus}
      slotProps={{ transition: { onExited } }}
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText id={bodyId}>{body}</DialogContentText>
        {children}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy} sx={IDENTITY_TARGET_SX}>
          {cancelLabel}
        </Button>
        <Button
          onClick={onConfirm}
          disabled={busy || confirmDisabled}
          variant="contained"
          color={destructive ? "error" : "primary"}
          sx={IDENTITY_TARGET_SX}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
