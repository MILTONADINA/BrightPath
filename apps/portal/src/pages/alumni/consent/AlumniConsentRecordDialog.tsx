/**
 * BPB-ALUMNI-PROFILE-CONSENT US-50.2 — dialog that hosts the read-only staff
 * consent record. MUI Dialog traps focus while open and returns it to the
 * opening button on close (Screen Requirements: focus management in dialogs);
 * the view only mounts while open, so no alumni read runs otherwise and the
 * record is dropped from memory as soon as the dialog closes.
 */
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import { AlumniConsentRecordView } from './AlumniConsentRecordView';
import { TARGET_SX } from './AlumniConsentSection.helpers';

export function AlumniConsentRecordDialog({
  alumniId,
  alumniName,
  onClose,
}: {
  alumniId: string | null;
  alumniName?: string;
  onClose: () => void;
}) {
  const open = alumniId !== null;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" aria-labelledby="alumni-consent-dialog-title" scroll="paper">
      <DialogTitle id="alumni-consent-dialog-title" sx={{ pr: 8 }}>
        Consent and visibility{alumniName ? ` — ${alumniName}` : ''}
        <IconButton
          aria-label="Close consent and visibility"
          onClick={onClose}
          sx={{ ...TARGET_SX, position: 'absolute', right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>{alumniId && <AlumniConsentRecordView alumniId={alumniId} />}</DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={TARGET_SX}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
