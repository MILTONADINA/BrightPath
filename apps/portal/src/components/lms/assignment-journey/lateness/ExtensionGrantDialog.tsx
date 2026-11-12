/**
 * US-64.4 grant an extension/accommodation fact: POST /assignments/:id/extensions with
 * { intent_id, studentRef, dueInstant, reasonCode } and the same Idempotency-Key.
 * The learner is addressed by the opaque studentRef from the scoped grader list and is shown
 * by display name only. The new due instant is confirmed in school time before sending.
 * A grant is an append-only fact version; any lateness re-derivation keeps the original fact.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyJourneyError, useJourneyIntent } from '@/hooks/queries/useLmsAssignmentJourney';
import { useExtensionGrant } from '@/hooks/queries/useLmsAssignmentJourneyLateness';
import { formatSchoolLocal } from '../journeyLabels';
import { JourneyErrorNotice, JourneyOfflineNotice } from '../JourneyStateNotice';
import { checkReasonCode } from './latenessLabels';

interface ExtensionGrantDialogProps {
  open: boolean;
  assignmentId: string;
  studentRef: string;
  learnerName: string;
  timeZone?: string;
  onClose: () => void;
}

/** `datetime-local` value -> ISO instant with offset; null when empty or unreadable. */
export function toDueInstant(local: string): string | null {
  if (!local) return null;
  const instant = new Date(local);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

export function ExtensionGrantDialog({ open, assignmentId, studentRef, learnerName, timeZone, onClose }: ExtensionGrantDialogProps) {
  const online = useOnlineStatus();
  const intentFor = useJourneyIntent();
  const grant = useExtensionGrant(assignmentId);
  const [due, setDue] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);
  const { reset } = grant;

  useEffect(() => {
    if (!open) { reset(); setDue(''); setReason(''); setTouched(false); }
  }, [open, reset]);
  useEffect(() => { if (grant.data || grant.error) bannerRef.current?.focus(); }, [grant.data, grant.error]);

  const dueInstant = toDueInstant(due);
  const check = checkReasonCode(reason);
  const ready = online && Boolean(dueInstant) && check.ok && !grant.isPending && !grant.data;
  const errorKind = grant.error ? classifyJourneyError(grant.error) : null;

  const submit = () => {
    setTouched(true);
    if (!ready || !dueInstant || !check.ok) return;
    // Same assignment + learner + due instant + reason is one intent; a retry replays it.
    const intent_id = intentFor(JSON.stringify(['extension', assignmentId, studentRef, dueInstant, check.code]));
    grant.mutate({ intent_id, studentRef, dueInstant, reasonCode: check.code });
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="extension-grant-title" fullWidth maxWidth="sm">
      <DialogTitle id="extension-grant-title">Grant extension — {learnerName}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            An extension is recorded as a new version. It does not change any mark, and earlier lateness facts are kept.
          </Typography>
          {!online && <JourneyOfflineNotice />}
          <TextField
            label="New due time"
            type="datetime-local"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            onBlur={() => setTouched(true)}
            required
            disabled={Boolean(grant.data)}
            error={touched && !dueInstant}
            helperText={
              touched && !dueInstant
                ? 'Enter the new due date and time.'
                : dueInstant
                  ? `In school time: ${formatSchoolLocal(dueInstant, timeZone)}`
                  : 'Entered in this device’s time; the school time is shown before you save.'
            }
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Reason code"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            required
            disabled={Boolean(grant.data)}
            error={touched && !check.ok}
            helperText={touched && !check.ok ? check.message : 'Use your school’s reason code.'}
            slotProps={{ htmlInput: { maxLength: 64, autoCapitalize: 'characters' } }}
          />
          <div ref={bannerRef} tabIndex={-1} aria-live="polite">
            {grant.data && (
              <Alert severity="success">
                <AlertTitle>{grant.data.replayed ? 'Already granted' : 'Extension granted'}</AlertTitle>
                Extension version {grant.data.body.version}, due {formatSchoolLocal(grant.data.body.dueAt, timeZone)}.
              </Alert>
            )}
            {errorKind === 'staleVersion' && (
              <Alert severity="warning" role="alert">
                <AlertTitle>Another extension was just recorded</AlertTitle>
                Someone granted an extension for this learner at the same time. Reload before trying again.
              </Alert>
            )}
            {grant.error && errorKind !== 'staleVersion' && (
              <JourneyErrorNotice
                error={grant.error}
                onRetry={submit}
                fallbackTitle="Could not grant the extension"
                copy={{ notFound: 'This learner or assignment is not one you can extend.' }}
              />
            )}
          </div>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{grant.data ? 'Close' : 'Cancel'}</Button>
        {!grant.data && (
          <Button
            variant="contained"
            onClick={submit}
            disabled={!ready}
            startIcon={grant.isPending ? <CircularProgress size={16} aria-hidden /> : undefined}
          >
            {grant.isPending ? 'Granting…' : 'Grant extension'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
