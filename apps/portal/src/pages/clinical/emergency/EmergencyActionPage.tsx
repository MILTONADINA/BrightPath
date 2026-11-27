/**
 * US-07.5 / FR-005: one-tap break-glass emergency action.
 *
 * The screen records who acted (the server takes the actor from the session),
 * why (required reason) and with what minimum disclosure. It never claims the
 * learner is safe and never authorizes diagnosis or treatment. The reminder,
 * outage banner and manual procedure are static, so they stay usable when the
 * service is down. Online only: nothing is saved locally.
 */
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  EMERGENCY_REASON_MAX,
  useEmergencyDisclosureScopes,
  useRecordEmergencyAction,
  type EmergencyActionInput,
  type EmergencyActionResult,
} from '@/hooks/clinical/useClinicalEmergency';
import {
  classifyClinicalError,
  isUuid,
  useStableIntent,
  type ClinicalError,
} from './clinicalActionShared';
import {
  ClinicalErrorNotice,
  OutcomeRegion,
  StateChip,
  type StateTone,
} from './ClinicalActionNotices';
import {
  EmergencyReminder,
  ManualProcedure,
  OutageBanner,
} from './EmergencyNotices';
import { EMERGENCY_MESSAGES as M, useBrowserOffline } from './EmergencyNotices.helpers';

function dispatchChip(state: string): { label: string; tone: StateTone } {
  if (state === 'sent') return { label: M.notifySent, tone: 'waiting' };
  if (state === 'refused') return { label: M.notifyRefused, tone: 'refused' };
  // pending, indeterminate or any unknown value: never shown as delivered.
  return { label: M.notifyPending, tone: 'unknown' };
}

function emergencyCopy(error: ClinicalError): string | null {
  return error.kind === 'denied' ? M.windowDenied : null;
}

export default function EmergencyActionPage() {
  const [params] = useSearchParams();
  const [learnerId, setLearnerId] = useState<string>(params.get('learner_id') ?? '');
  const [reason, setReason] = useState('');
  const [scope, setScope] = useState('');
  const [error, setError] = useState<ClinicalError | null>(null);
  const [result, setResult] = useState<EmergencyActionResult | null>(null);
  const [locked, setLocked] = useState<EmergencyActionInput | null>(null);
  const [releaseBlocked, setReleaseBlocked] = useState(false);
  const scopes = useEmergencyDisclosureScopes();
  const intent = useStableIntent();
  const mutation = useRecordEmergencyAction();
  const offline = useBrowserOffline();

  const learnerValid = isUuid(learnerId);
  const reasonValid = reason.trim().length > 0 && reason.length <= EMERGENCY_REASON_MAX;
  const scopeValid = scopes.available && scopes.options.some((o) => o.value === scope);
  const busy = mutation.isPending;
  const canSubmit =
    learnerValid && reasonValid && scopeValid && !busy && !locked && !releaseBlocked && !result;

  const send = (payload: EmergencyActionInput) => {
    mutation.mutate(payload, {
      onSuccess: (data) => {
        setResult(data);
        setError(null);
        setLocked(null);
        intent.renew();
      },
      onError: (err) => {
        const classified = classifyClinicalError(err);
        setError(classified);
        if (classified.kind === 'not_confirmed') {
          // A lost response may have landed: only the same request may be replayed.
          setLocked(payload);
          return;
        }
        setLocked(null);
        intent.renew();
        if (classified.kind === 'release_unavailable') setReleaseBlocked(true);
      },
    });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    send({
      learner_id: learnerId.trim(),
      intent_id: intent.intentId,
      reason,
      disclosure_scope: scope,
    });
  };

  const startAnother = () => {
    setResult(null);
    setError(null);
    setReason('');
    setScope('');
  };

  const showOutage = offline || error?.kind === 'not_confirmed';
  const fieldsDisabled = busy || locked !== null || result !== null;

  return (
    <Box component="main" sx={{ maxWidth: 720, marginInline: 'auto', paddingInline: 2, paddingBlock: 3 }}>
      <Typography variant="h4" component="h1" sx={{ marginBlockEnd: 2 }}>
        {M.title}
      </Typography>
      <EmergencyReminder />
      {showOutage && <OutageBanner />}

      <Box component="form" noValidate onSubmit={onSubmit} aria-label={M.title}>
        <TextField
          label={M.learnerLabel}
          value={learnerId}
          onChange={(e) => setLearnerId(e.target.value)}
          error={learnerId !== '' && !learnerValid}
          helperText={learnerId !== '' && !learnerValid ? M.learnerInvalid : M.learnerHelp}
          disabled={fieldsDisabled}
          required
          fullWidth
          margin="normal"
          inputProps={{ autoComplete: 'off' }}
        />
        <TextField
          select
          label={M.scopeLabel}
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          helperText={scopes.available ? M.scopeHelp : M.scopeUnavailable}
          error={!scopes.available}
          disabled={fieldsDisabled || !scopes.available}
          required
          fullWidth
          margin="normal"
          SelectProps={{ inputProps: { 'data-testid': 'disclosure-scope' } }}
        >
          {scopes.options.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label={M.reasonLabel}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          helperText={`${M.reasonHelp} (${reason.length}/${EMERGENCY_REASON_MAX})`}
          error={reason.length > EMERGENCY_REASON_MAX}
          disabled={fieldsDisabled}
          required
          fullWidth
          multiline
          minRows={3}
          margin="normal"
        />
        <Button
          type="submit"
          variant="contained"
          color="error"
          size="large"
          fullWidth
          disabled={!canSubmit}
          sx={{ minHeight: 56, marginBlockStart: 2 }}
        >
          {M.submit}
        </Button>
      </Box>

      <OutcomeRegion>
        {error && (
          <ClinicalErrorNotice
            error={error}
            copyFor={emergencyCopy}
            onRetrySame={locked ? () => send(locked) : undefined}
            retryDisabled={busy}
          />
        )}
        {result && (
          <Alert severity="success" data-testid="emergency-recorded">
            <AlertTitle>{M.recordedTitle}</AlertTitle>
            <Typography component="p">{M.recordedBody}</Typography>
            {result.replayed && <Typography component="p">{M.replayed}</Typography>}
            <Box sx={{ marginBlockStart: 1 }}>
              <StateChip label={M.reviewRequired} tone="waiting" testId="emergency-review-chip" />
              <StateChip {...dispatchChip(result.dispatch_state)} testId="emergency-dispatch-chip" />
            </Box>
            <Button variant="text" onClick={startAnother} sx={{ minHeight: 48 }}>
              {M.recordAnother}
            </Button>
          </Alert>
        )}
      </OutcomeRegion>

      <ManualProcedure />
    </Box>
  );
}
