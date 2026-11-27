/**
 * FR-014: the assessed employee retains a response or accommodation request
 * against the exact version, and appeals that version (once). Intents survive
 * only a no-response failure so a retry replays instead of duplicating.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  appealAssessment,
  respondToAssessment,
  type WorkLeaveResponseKind,
} from '@/lib/api/work-leave/assessments';
import { newWorkLeaveIntentId } from '@/lib/api/work-leave/timesheets';
import { classifyWorkLeaveError, isDeniedKind, type WorkLeaveError } from './workLeaveErrors';
import { InlineError } from './WorkLeaveStatus';

interface AssessmentEmployeeActionsProps {
  assessmentId: string;
  version: number;
  appealed: boolean;
  online: boolean;
  onChanged: () => void;
  onDenied: (error: WorkLeaveError) => void;
}

type Pending = { kind: 'response' | 'appeal'; intent: string; digest: string } | null;

export default function AssessmentEmployeeActions({
  assessmentId,
  version,
  appealed,
  online,
  onChanged,
  onDenied,
}: AssessmentEmployeeActionsProps) {
  const [kind, setKind] = useState<WorkLeaveResponseKind>('RESPONSE');
  const [body, setBody] = useState('');
  const [grounds, setGrounds] = useState('');
  const [appealOpen, setAppealOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WorkLeaveError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  const intentFor = (action: 'response' | 'appeal', digest: string): string => {
    if (pending && pending.kind === action && pending.digest === digest) return pending.intent;
    const intent = newWorkLeaveIntentId();
    setPending({ kind: action, intent, digest });
    return intent;
  };

  const run = async (action: 'response' | 'appeal', digest: string, call: (intent: string) => Promise<unknown>, done: string) => {
    const intent = intentFor(action, digest);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await call(intent);
      setPending(null);
      setNotice(done);
      onChanged();
      return true;
    } catch (err) {
      const classified = classifyWorkLeaveError(err);
      if (classified.kind !== 'offline') setPending(null);
      if (isDeniedKind(classified.kind)) onDenied(classified);
      else setError(classified);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submitResponse = async () => {
    const text = body.trim();
    if (!text || busy || !online) return;
    const ok = await run(
      'response',
      `${version}|${kind}|${text}`,
      (intent) => respondToAssessment(assessmentId, { version, kind, body: text }, intent),
      kind === 'ACCOMMODATION_REQUEST' ? 'Your accommodation request is saved.' : 'Your response is saved.',
    );
    if (ok) setBody('');
  };

  const submitAppeal = async () => {
    const text = grounds.trim();
    if (!text || busy || !online) return;
    const ok = await run(
      'appeal',
      `${version}|${text}`,
      (intent) => appealAssessment(assessmentId, { version, grounds: text }, intent),
      `Your appeal of version ${version} is submitted.`,
    );
    setAppealOpen(false);
    if (ok) setGrounds('');
  };

  return (
    <Stack spacing={2} sx={{ mt: 3 }} component="section" aria-labelledby="assessment-respond-title">
      <Typography id="assessment-respond-title" component="h3" variant="subtitle1">
        Respond to version {version}
      </Typography>
      {error && <InlineError error={error} subject="assessment" />}
      {notice && <Alert severity="success" role="status">{notice}</Alert>}
      <RadioGroup row value={kind} onChange={(e) => setKind(e.target.value as WorkLeaveResponseKind)} aria-label="Response type">
        <FormControlLabel value="RESPONSE" control={<Radio />} label="Response" />
        <FormControlLabel value="ACCOMMODATION_REQUEST" control={<Radio />} label="Accommodation request" />
      </RadioGroup>
      <TextField
        label={kind === 'ACCOMMODATION_REQUEST' ? 'Your accommodation request' : 'Your response'}
        multiline
        minRows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 4000 } }}
        helperText={`${body.length}/4000. Your response is kept with this version.`}
        disabled={busy || !online}
      />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <Button variant="contained" onClick={() => { void submitResponse(); }} disabled={!body.trim() || busy || !online} sx={{ minHeight: 48 }}>
          Save response
        </Button>
        <Button variant="outlined" onClick={() => setAppealOpen(true)} disabled={appealed || busy || !online} sx={{ minHeight: 48 }}>
          {appealed ? `Version ${version} appealed` : 'Appeal this assessment'}
        </Button>
      </Stack>

      <Dialog open={appealOpen} onClose={busy ? undefined : () => setAppealOpen(false)} aria-labelledby="assessment-appeal-title" fullWidth maxWidth="sm">
        <DialogTitle id="assessment-appeal-title">Appeal version {version}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Explain why you disagree with this version. Your appeal is kept with it.
          </DialogContentText>
          <TextField
            label="Grounds for appeal"
            required
            fullWidth
            multiline
            minRows={3}
            value={grounds}
            onChange={(e) => setGrounds(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            helperText={`${grounds.length}/2000`}
            disabled={busy}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAppealOpen(false)} disabled={busy} sx={{ minHeight: 48 }}>Cancel</Button>
          <Button variant="contained" onClick={() => { void submitAppeal(); }} disabled={!grounds.trim() || busy || !online} sx={{ minHeight: 48 }}>
            Submit appeal
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
