/**
 * features/feature-09 US-09.1 (FR-016). Report one message: category list,
 * short note (280 characters), what happens next and who sees it, and the
 * reporter safety notice. A report is never a finding. Focus moves into the
 * dialog on open and back to the trigger on close (MUI Dialog).
 */

import { useId, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import {
  REPORT_NOTE_MAX,
  errorCode,
  type ReportPurpose,
  type ReportReason,
  reportMessage,
} from '@/lib/api/comm-safety';
import { useIntent, useOnline } from './hooks';
import { MutationError, OFFLINE_MESSAGE } from './SafetyStates';
import { TOUCH_TARGET } from './SafetyStates.helpers';
import { RENEW_INTENT_CODES } from './errorMessages';

/**
 * The backend CreateMessageReportDto has no note field yet and refuses unknown
 * fields, so the note is only shown once the backend accepts it (notes.md).
 */
export const REPORT_NOTE_ACCEPTED_BY_BACKEND = false;

const PURPOSE_LABELS: Record<ReportPurpose, string> = {
  abuse: 'Abuse or misuse of messaging',
  safeguarding: 'A child’s or person’s safety (safeguarding)',
};

const REASON_LABELS: Record<ReportReason, string> = {
  harassment: 'Harassment or bullying',
  threat: 'A threat',
  sexual_content: 'Sexual content',
  safeguarding_concern: 'A safeguarding concern',
  other: 'Something else',
};

export const REPORT_RECEIVED_COPY =
  'Thank you. We have your report. A trained reviewer will look at it. You may not hear back about the details.';

export interface ReportMessageDialogProps {
  open: boolean;
  onClose: () => void;
  conversationId: string;
  messageId: string;
}

export function ReportMessageDialog({
  open,
  onClose,
  conversationId,
  messageId,
}: ReportMessageDialogProps) {
  const titleId = useId();
  const online = useOnline();
  const { intentId, renew } = useIntent();
  const [purpose, setPurpose] = useState<ReportPurpose | ''>('');
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [note, setNote] = useState('');
  const mutation = useMutation({
    mutationFn: () =>
      reportMessage({
        intent_id: intentId,
        conversation_id: conversationId,
        message_id: messageId,
        purpose: purpose as ReportPurpose,
        reason_code: reason as ReportReason,
      }),
    onError: (error) => {
      const code = errorCode(error);
      if (code && RENEW_INTENT_CODES.has(code)) renew();
    },
  });

  const close = () => {
    if (mutation.isSuccess) {
      renew();
      setPurpose('');
      setReason('');
      setNote('');
      mutation.reset();
    }
    onClose();
  };

  const canSubmit = online && purpose !== '' && reason !== '' && !mutation.isPending;

  return (
    <Dialog open={open} onClose={close} aria-labelledby={titleId} fullWidth maxWidth="sm">
      <DialogTitle id={titleId}>Report this message</DialogTitle>
      <DialogContent>
        {mutation.isSuccess ? (
          <Alert severity="success" role="status" aria-live="polite">
            {REPORT_RECEIVED_COPY}
          </Alert>
        ) : (
          <>
            <Alert severity="warning" sx={{ mb: 2 }}>
              If anyone is in danger right now, contact the school or emergency services
              straight away. Do not wait for this report.
            </Alert>
            {!online && (
              <Alert severity="info" role="status" sx={{ mb: 2 }}>
                {OFFLINE_MESSAGE}
              </Alert>
            )}
            <FormControl component="fieldset" required sx={{ mb: 2 }}>
              <FormLabel component="legend">What kind of report is this?</FormLabel>
              <RadioGroup
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as ReportPurpose)}
              >
                {(Object.keys(PURPOSE_LABELS) as ReportPurpose[]).map((p) => (
                  <FormControlLabel
                    key={p}
                    value={p}
                    control={<Radio />}
                    label={PURPOSE_LABELS[p]}
                    sx={TOUCH_TARGET}
                  />
                ))}
              </RadioGroup>
            </FormControl>
            <FormControl component="fieldset" required sx={{ mb: 2, display: 'block' }}>
              <FormLabel component="legend">What happened?</FormLabel>
              <RadioGroup
                value={reason}
                onChange={(e) => setReason(e.target.value as ReportReason)}
              >
                {(Object.keys(REASON_LABELS) as ReportReason[]).map((r) => (
                  <FormControlLabel
                    key={r}
                    value={r}
                    control={<Radio />}
                    label={REASON_LABELS[r]}
                    sx={TOUCH_TARGET}
                  />
                ))}
              </RadioGroup>
            </FormControl>
            {REPORT_NOTE_ACCEPTED_BY_BACKEND && (
              <TextField
                label="Short note (optional)"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, REPORT_NOTE_MAX))}
                multiline
                minRows={2}
                fullWidth
                inputProps={{ maxLength: REPORT_NOTE_MAX }}
                helperText={`${note.length} of ${REPORT_NOTE_MAX} characters`}
                sx={{ mb: 2 }}
              />
            )}
            <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 600 }}>
              What happens next
            </Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              A trained reviewer will look at the reported message. A report is not a finding
              that anyone broke the rules. Reporting the same message again does not open a
              second report.
            </Typography>
            <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 600 }}>
              Who sees it
            </Typography>
            <Typography variant="body2">
              Only reviewers authorised by your school see this report, and they see only the
              minimum needed to review it.
            </Typography>
            <MutationError error={mutation.error} />
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} sx={TOUCH_TARGET}>
          {mutation.isSuccess ? 'Close' : 'Cancel'}
        </Button>
        {!mutation.isSuccess && (
          <Button
            variant="contained"
            onClick={() => mutation.mutate()}
            disabled={!canSubmit}
            sx={TOUCH_TARGET}
          >
            {mutation.isPending ? 'Sending…' : 'Send report'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
