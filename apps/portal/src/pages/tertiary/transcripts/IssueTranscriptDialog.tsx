/**
 * FR-018 / US-90.10: the issuer asks NestJS to issue. The server freezes one consistent
 * source set, builds the content-addressed artifact, signs the exact bytes with the active
 * issuer key and verifies them; the client sends no document, bytes or digest. After the
 * call the dialog shows the source-frozen record the server returned.
 * Not configured: readiness names the missing authorities, and a 503 unconfigured signer
 * or 422 TTL-not-configured answer is shown as "not configured", never retried silently.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  TRANSCRIPT_FIELD_CATALOGUE,
  type TranscriptField,
  type TranscriptIssuance,
} from '@/lib/api/transcript-issuance';
import {
  useIntentId,
  useIssueTranscript,
  useOfficialTranscriptReadiness,
} from '@/hooks/useTranscriptIssuance';
import { classifyTranscriptError, classifyTranscriptSaveError } from './transcript-errors';
import { TranscriptStateAlert } from './TranscriptQueueStates';
import { IssuanceSourcePreview } from './IssuanceSourcePreview';

const FIELD_TEXT: Record<TranscriptField, string> = {
  learner_name: 'Learner name',
  student_number: 'Student number',
  programme_name: 'Programme',
  courses: 'Courses',
  credits_earned: 'Credits earned',
  cumulative_gpa: 'Cumulative GPA',
  completion_status: 'Completion status',
  issue_date: 'Issue date',
};

interface Props {
  open: boolean;
  requestId: string;
  disabled: boolean;
  onClose: () => void;
  onIssued: (issuance: TranscriptIssuance) => void;
}

export function IssueTranscriptDialog({ open, requestId, disabled, onClose, onIssued }: Props) {
  const [issuerId, setIssuerId] = useState('');
  const [fields, setFields] = useState<TranscriptField[]>([]);
  const [issued, setIssued] = useState<TranscriptIssuance | null>(null);
  const readiness = useOfficialTranscriptReadiness();
  const mutation = useIssueTranscript(requestId);
  const { intentFor, rotate } = useIntentId();

  const notConfigured = readiness.data?.status === 'not_configured' ? readiness.data.missing : null;
  const ready =
    !disabled && readiness.data?.status === 'ready' && issuerId.trim() !== '' && fields.length > 0;

  const toggle = (field: TranscriptField) =>
    setFields((current) =>
      current.includes(field) ? current.filter((f) => f !== field) : [...current, field],
    );

  const submit = () => {
    if (!ready) return;
    const body = {
      issuer_id: issuerId.trim(),
      requested_fields: TRANSCRIPT_FIELD_CATALOGUE.filter((f) => fields.includes(f)),
    };
    const intent_id = intentFor(JSON.stringify(body));
    mutation.mutate(
      { ...body, intent_id },
      {
        onSuccess: (issuance) => {
          rotate();
          setIssued(issuance);
          onIssued(issuance);
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="transcript-issue-title">
      <DialogTitle id="transcript-issue-title">Issue official transcript</DialogTitle>
      <DialogContent>
        {issued ? (
          <IssuanceSourcePreview issuance={issued} />
        ) : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            {readiness.isLoading && <Skeleton variant="rounded" height={48} />}
            {readiness.isError && <TranscriptStateAlert error={classifyTranscriptError(readiness.error)} />}
            {notConfigured && (
              <Alert severity="warning" data-testid="transcript-issue-not-configured">
                <AlertTitle>Not configured</AlertTitle>
                Official issuance needs: {notConfigured.join(', ')}.
              </Alert>
            )}
            <Alert severity="info">
              The server freezes the published source, builds and signs the exact bytes, and verifies
              them before anything is issued. A PDF made in the browser is never an issued transcript.
            </Alert>
            <TextField
              label="Issuer identifier"
              value={issuerId}
              onChange={(e) => setIssuerId(e.target.value)}
              inputProps={{ maxLength: 100 }}
              required
            />
            <FormLabel component="legend">Fields to include (the issuer schema must permit each)</FormLabel>
            <FormGroup>
              {TRANSCRIPT_FIELD_CATALOGUE.map((field) => (
                <FormControlLabel
                  key={field}
                  control={<Checkbox checked={fields.includes(field)} onChange={() => toggle(field)} />}
                  label={FIELD_TEXT[field]}
                />
              ))}
            </FormGroup>
            {mutation.isError && (
              <TranscriptStateAlert
                error={classifyTranscriptSaveError(mutation.error)}
                onRetry={() => {
                  mutation.reset();
                  void readiness.refetch();
                }}
              />
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{issued ? 'Done' : 'Cancel'}</Button>
        {!issued && (
          <Button variant="contained" onClick={submit} disabled={!ready || mutation.isPending}>
            {mutation.isPending ? 'Issuing...' : 'Issue'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
