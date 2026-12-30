// FR-006 "Report a concern" / complaint. POST .../complaints routes to the
// safeguarding team and pauses (suspends) the relationship. The control that
// opens this dialog is always visible; when online reporting cannot be sent
// (offline, not in this release, no valid relationship) the dialog still
// opens and says so plainly instead of hiding the path.

import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  raiseMentorshipComplaint,
  type MentorshipComplaintCategory,
  type MentorshipComplaintInput,
  type MentorshipComplaintRecord,
} from '@/lib/api/alumni-mentorship';
import type { MentorshipError } from './mentorship-errors';
import { MentorshipErrorAlert } from './mentorship-ui';
import { TARGET_SX } from './mentorship-ui.helpers';
import { useMentorshipIntent } from './useMentorshipIntent';

const SUMMARY_MIN = 3;
const SUMMARY_MAX = 1000;

const CATEGORIES: { value: MentorshipComplaintCategory; label: string }[] = [
  { value: 'SAFETY', label: 'Safety' },
  { value: 'CONDUCT', label: 'Conduct' },
  { value: 'CONTACT', label: 'Contact outside the programme' },
  { value: 'OTHER', label: 'Something else' },
];

interface Props {
  relationshipId: string | null;
  /** Why online reporting cannot be sent right now, or null when it can. */
  unavailableReason: string | null;
  onClose: () => void;
  onRaised: (record: MentorshipComplaintRecord) => void;
  onError: (error: MentorshipError) => void;
}

const FALLBACK_GUIDANCE =
  "If someone may be at risk, tell your school's designated safeguarding lead now.";

export default function MentorshipConcernDialog(props: Props) {
  const { relationshipId, unavailableReason, onClose, onRaised, onError } = props;
  const [category, setCategory] = useState<MentorshipComplaintCategory | ''>('');
  const [summary, setSummary] = useState('');
  const send = useMemo(
    () => (input: MentorshipComplaintInput, intentId: string) =>
      raiseMentorshipComplaint(relationshipId ?? '', input, intentId),
    [relationshipId],
  );
  const intent = useMentorshipIntent(send);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';
  const canSend = unavailableReason === null && relationshipId !== null;
  const valid = category !== '' && summary.trim().length >= SUMMARY_MIN;

  const handle = (out: Awaited<ReturnType<typeof intent.submit>>) => {
    if (out.result) onRaised(out.result);
    else if (out.error && out.error.kind !== 'network') onError(out.error);
  };

  const submit = async () => {
    if (!canSend || !valid || busy || checking || !category) return;
    handle(await intent.submit({ category, summary: summary.trim() }));
  };

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      disableRestoreFocus
      fullWidth
      maxWidth="sm"
      aria-labelledby="mentorship-concern-title"
    >
      <DialogTitle id="mentorship-concern-title">Report a concern</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {!canSend ? (
            <Alert severity="info" role="status" data-testid="mentorship-concern-unavailable">
              {unavailableReason ?? 'This relationship could not be identified.'} {FALLBACK_GUIDANCE}
            </Alert>
          ) : (
            <>
              <Typography variant="body2">
                Your report goes to the safeguarding team, and the relationship is paused while
                they review it. Do not include phone numbers, addresses or other contact details.
              </Typography>
              <TextField
                select
                label="What is the concern about?"
                required
                value={category}
                disabled={busy || checking}
                onChange={(e) => setCategory(e.target.value as MentorshipComplaintCategory)}
              >
                {CATEGORIES.map((c) => (
                  <MenuItem key={c.value} value={c.value} sx={{ minHeight: 48 }}>
                    {c.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Describe what happened"
                required
                multiline
                minRows={4}
                value={summary}
                disabled={busy || checking}
                onChange={(e) => setSummary(e.target.value.slice(0, SUMMARY_MAX))}
                helperText={`Required. ${summary.length}/${SUMMARY_MAX} characters.`}
                slotProps={{ htmlInput: { maxLength: SUMMARY_MAX } }}
              />
              <Typography variant="body2">{FALLBACK_GUIDANCE}</Typography>
            </>
          )}
          {busy && (
            <Typography role="status" variant="body2">
              Sending your report.
            </Typography>
          )}
          {checking && (
            <Alert severity="warning" role="alert">
              We could not confirm whether your report was received. Check its status: this sends
              the same report again and can never file it twice.
            </Alert>
          )}
          {intent.error && !checking && <MentorshipErrorAlert error={intent.error} />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy} sx={TARGET_SX}>
          {canSend ? 'Cancel' : 'Close'}
        </Button>
        {canSend &&
          (checking ? (
            <Button
              variant="contained"
              sx={TARGET_SX}
              onClick={() => { void intent.checkStatus().then(handle); }}
            >
              Check status
            </Button>
          ) : (
            <Button
              variant="contained"
              color="error"
              sx={TARGET_SX}
              disabled={!valid || busy}
              onClick={() => { void submit(); }}
            >
              Send to safeguarding
            </Button>
          ))}
      </DialogActions>
    </Dialog>
  );
}
