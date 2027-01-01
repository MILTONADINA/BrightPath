/**
 * feature-17 Exit scheduler (Screen Requirements): effective instant, a
 * preview of what will be fenced at that instant, and cancel. States:
 * scheduled, cancelled, fenced. Scheduling fences nothing now; fencing is done
 * by the grant/session workflow at the boundary, and employment, academic and
 * financial history is kept (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001).
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  cancelEmploymentExit,
  scheduleEmploymentExit,
  type HrExitRecord,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import { EmploymentErrorAlert } from './EmploymentStatePanels';
import { wrapTextSx } from './EmploymentStatePanels.helpers';
import { useDraftIntent } from './useDraftIntent';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import { localInputToOffsetInstant, validateReason, type FieldErrors } from './employmentForm';

export interface ExitSchedulerProps {
  employmentId: string;
  exit: HrExitRecord | null;
  online: boolean;
  onChange: (exit: HrExitRecord) => void;
  /** The employment version on screen; an exit is scheduled against it. */
  expectedVersion?: number;
}

const STATE_TEXT: Record<HrExitRecord['state'], string> = {
  scheduled: 'Exit scheduled',
  cancelled: 'Exit cancelled. Nothing was fenced.',
  effected: 'Exit took effect. Access at this school was fenced; history is kept.',
};

function FencePreview({ instant }: { instant: string | null }) {
  return (
    <Box component="section" aria-label="What happens at the exit instant" sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
      <Typography variant="subtitle2" component="h4">
        {instant ? `At ${instant}:` : 'At the exit instant:'}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 3 }}>
        <li>This person&apos;s role grants and sessions at this school are fenced.</li>
        <li>Grants at any other organisation are not touched.</li>
        <li>Employment, academic and financial history is kept.</li>
        <li>Nothing is fenced before that instant, and you can cancel until then.</li>
      </Box>
    </Box>
  );
}

export function ExitScheduler({ employmentId, exit, online, onChange, expectedVersion = 1 }: ExitSchedulerProps) {
  const [when, setWhen] = useState('');
  const [reason, setReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<EmploymentError | null>(null);
  const [busy, setBusy] = useState(false);
  const scheduleIntent = useDraftIntent();
  const cancelIntent = useDraftIntent();
  const instant = localInputToOffsetInstant(when);
  const scheduled = exit?.state === 'scheduled';

  const run = async (action: () => Promise<HrExitRecord>) => {
    setBusy(true);
    setError(null);
    try {
      const answered = await action();
      // An answered act ends its intent; only a lost answer keeps it.
      scheduleIntent.reset();
      cancelIntent.reset();
      onChange(answered);
    } catch (e: unknown) {
      setError(classifyEmploymentError(e));
    } finally {
      setBusy(false);
    }
  };

  const schedule = async (event: FormEvent) => {
    event.preventDefault();
    const errors: FieldErrors = { ...validateReason(reason) };
    if (!instant) errors.effective_at = 'Enter the date and time the exit takes effect.';
    else if (new Date(instant).getTime() < Date.now()) errors.effective_at = 'The exit instant must be now or later.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !online || !instant) return;
    const body = { effective_at: instant, reason: reason.trim(), expected_version: expectedVersion };
    const id = scheduleIntent.intentFor({ employmentId, body });
    await run(() => withStepUp('ROLE_GRANT', () => scheduleEmploymentExit(employmentId, id, body)));
  };

  const cancel = async (event: FormEvent) => {
    event.preventDefault();
    const errors = validateReason(cancelReason, 'cancel_reason');
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !online) return;
    const text = cancelReason.trim();
    const id = cancelIntent.intentFor({ employmentId, text });
    await run(() => withStepUp('ROLE_GRANT', () => cancelEmploymentExit(employmentId, id, text)));
  };

  return (
    <Box component="section" aria-labelledby="employment-exit-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="employment-exit-heading" variant="h6" component="h3">Exit</Typography>
      {error && <EmploymentErrorAlert error={error} />}
      {exit && (
        <Alert severity={exit.state === 'cancelled' ? 'info' : 'warning'} role="status">
          <Box component="span" sx={wrapTextSx}>
            {STATE_TEXT[exit.state]}
            {exit.state !== 'cancelled' ? ` Effective instant: ${exit.effective_at}.` : ''}
          </Box>
        </Alert>
      )}
      {scheduled && exit ? (
        <Box component="form" noValidate onSubmit={(e) => void cancel(e)} aria-label="Cancel scheduled exit" sx={{ display: 'grid', gap: 2 }}>
          <FencePreview instant={exit.effective_at} />
          <Typography variant="body2">Someone other than the person who scheduled this exit must cancel it.</Typography>
          <TextField label="Reason for cancelling" required value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)} error={!!fieldErrors.cancel_reason}
            helperText={fieldErrors.cancel_reason} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <Box>
            <Button type="submit" variant="outlined" disabled={busy || !online}>
              {busy ? 'Cancelling…' : 'Cancel scheduled exit'}
            </Button>
          </Box>
        </Box>
      ) : exit?.state === 'effected' ? null : (
        <Box component="form" noValidate onSubmit={(e) => void schedule(e)} aria-label="Schedule exit" sx={{ display: 'grid', gap: 2 }}>
          <TextField label="Exit takes effect at" type="datetime-local" required value={when}
            onChange={(e) => setWhen(e.target.value)} error={!!fieldErrors.effective_at}
            helperText={fieldErrors.effective_at ?? (instant ? `Will be sent as ${instant}` : 'Date and time on this device’s clock.')}
            slotProps={{ inputLabel: { shrink: true } }} />
          <FencePreview instant={instant} />
          <TextField label="Reason for the exit" required multiline minRows={2} value={reason}
            onChange={(e) => setReason(e.target.value)} error={!!fieldErrors.reason}
            helperText={fieldErrors.reason} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <Box>
            <Button type="submit" variant="contained" color="warning" disabled={busy || !online}>
              {busy ? 'Scheduling…' : 'Schedule exit'}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}
