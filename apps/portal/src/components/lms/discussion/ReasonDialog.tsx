/**
 * The one dialog every feature-67 transition uses: it asks for a reason (the
 * minimum evidence), optionally an opaque evidence reference and one extra
 * text field, and states exactly what the server stores. Focus returns to the
 * triggering control when the dialog closes (WCAG 2.2 AA, 2.4.3).
 */

import { useEffect, useId, useState, type RefObject } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { LMS_EVIDENCE_REF_MAX, LMS_REASON_MAX } from '@/lib/api/lms/discussion';
import type { DiscussionRefusal } from './discussionErrors';

export interface ReasonDialogExtraField {
  label: string;
  max: number;
  initial?: string;
  helper?: string;
}

export interface ReasonDialogValues {
  reason: string;
  evidenceRef: string;
  extra: string;
}

export interface ReasonDialogProps {
  open: boolean;
  title: string;
  actionLabel: string;
  /** Plain-language list of what the server records for this action. */
  stored: readonly string[];
  extraField?: ReasonDialogExtraField;
  showEvidenceRef?: boolean;
  pending: boolean;
  offline: boolean;
  refusal: DiscussionRefusal | null;
  returnFocusRef?: RefObject<HTMLElement | null>;
  onSubmit: (values: ReasonDialogValues) => void;
  onClose: () => void;
}

export function ReasonDialog(props: ReasonDialogProps) {
  const { open, extraField, showEvidenceRef = true, pending, offline, refusal } = props;
  const [reason, setReason] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [extra, setExtra] = useState('');
  const titleId = useId();
  const storedId = useId();

  useEffect(() => {
    if (open) {
      setReason('');
      setEvidenceRef('');
      setExtra(extraField?.initial ?? '');
    }
  }, [open, extraField?.initial]);

  const reasonOk = reason.trim().length > 0 && reason.length <= LMS_REASON_MAX;
  const extraOk = !extraField || (extra.trim().length > 0 && extra.length <= extraField.max);
  const evidenceOk = evidenceRef.length <= LMS_EVIDENCE_REF_MAX;
  const canSubmit = reasonOk && extraOk && evidenceOk && !pending && !offline;

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : props.onClose}
      aria-labelledby={titleId}
      aria-describedby={storedId}
      fullWidth
      maxWidth="sm"
      slotProps={{ transition: { onExited: () => props.returnFocusRef?.current?.focus() } }}
    >
      <DialogTitle id={titleId}>{props.title}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box id={storedId}>
          <DialogContentText component="div">
            <Typography variant="subtitle2" component="p" sx={{ mb: 0.5 }}>
              What is stored
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 3 }}>
              {props.stored.map((line) => (
                <li key={line}>
                  <Typography variant="body2" component="span">
                    {line}
                  </Typography>
                </li>
              ))}
            </Box>
          </DialogContentText>
        </Box>
        {extraField && (
          <TextField
            label={extraField.label}
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
            multiline
            minRows={3}
            required
            slotProps={{ htmlInput: { maxLength: extraField.max } }}
            helperText={extraField.helper ?? `${extra.length} / ${extraField.max} characters`}
          />
        )}
        <TextField
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          multiline
          minRows={2}
          required
          slotProps={{ htmlInput: { maxLength: LMS_REASON_MAX } }}
          helperText={`${reason.length} / ${LMS_REASON_MAX} characters`}
        />
        {showEvidenceRef && (
          <TextField
            label="Evidence reference (optional)"
            value={evidenceRef}
            onChange={(e) => setEvidenceRef(e.target.value)}
            slotProps={{ htmlInput: { maxLength: LMS_EVIDENCE_REF_MAX } }}
            helperText="An opaque reference only, such as a case or document number. Do not paste content here."
          />
        )}
        {offline && (
          <Alert severity="warning">You are offline. Nothing is saved or queued; try again when you are online.</Alert>
        )}
        {refusal && (
          <Alert severity={refusal.kind === 'stale' ? 'warning' : 'error'} role="alert">
            {refusal.message}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={props.onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!canSubmit}
          onClick={() => props.onSubmit({ reason, evidenceRef, extra })}
        >
          {pending ? 'Sending…' : props.actionLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
