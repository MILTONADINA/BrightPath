/**
 * Add staff entry point.
 *
 * O-21-2 / DC-3 and FR-019 / FR-020: staff are no longer created with a
 * role-string account and an invitation in one step. An invitation is issued
 * only through the identity invitation flow (POST /identity/invitations),
 * which binds a hashed, scope-bound secret within the inviter's server-side
 * ceiling and grants nothing until acceptance. This dialog therefore sends
 * nothing itself: it hands the admin to the identity invitations page. There
 * is no resend; an expired or lost link is replaced by a new invitation.
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { useNavigate } from "react-router-dom";
import { IDENTITY_INVITATIONS_PATH } from "./PendingInvitationsTab";

interface AddStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ADD_STAFF_IDENTITY_COPY =
  "Staff join by accepting an invitation. Invitations are issued from the identity " +
  "invitations page, where you choose the school and the access the invitation may " +
  "grant. Nothing is granted until the invited person accepts.";

export function AddStaffDialog({ open, onOpenChange }: AddStaffDialogProps) {
  const navigate = useNavigate();

  const openInvitations = () => {
    onOpenChange(false);
    void navigate(IDENTITY_INVITATIONS_PATH); // void: router navigation does not reject unhandled
  };

  return (
    <Dialog
      open={open}
      onClose={() => onOpenChange(false)}
      aria-labelledby="add-staff-dialog-title"
      aria-describedby="add-staff-dialog-description"
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id="add-staff-dialog-title" sx={{ fontSize: "1.125rem", pb: 0.5 }}>
        Add Staff Member
      </DialogTitle>
      <DialogContent sx={{ p: 2 }}>
        <DialogContentText id="add-staff-dialog-description" sx={{ fontSize: "0.875rem" }}>
          {ADD_STAFF_IDENTITY_COPY}
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2 }}>
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
          <Button
            type="button"
            variant="outlined"
            onClick={() => onOpenChange(false)}
            sx={{ minHeight: 48, minWidth: 48 }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="contained"
            onClick={openInvitations}
            sx={{ minHeight: 48, minWidth: 48 }}
          >
            Invite staff
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
