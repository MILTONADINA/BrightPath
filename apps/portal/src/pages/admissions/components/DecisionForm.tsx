/**
 * Record one reasoned admission decision (FR-004). Reasons are required (1 to
 * 10, at most 500 characters each). The decision is bound to the application
 * version the decision-maker read; a stale base (409 STALE_EVIDENCE or
 * STALE_CAPACITY) blocks it and asks for a reload. No score field exists.
 */
import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  recordAdmissionsDecision,
  type AdmissionsReviewerPacket,
  type RecordDecisionBody,
} from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

const MAX_REASONS = 10;
const MAX_REASON_LENGTH = 500;

export function DecisionForm({
  packet, organizationId, onSaved,
}: {
  packet: AdmissionsReviewerPacket;
  organizationId: string;
  onSaved: () => void;
}) {
  const [outcome, setOutcome] = useState<'' | 'ADMIT' | 'REJECT'>('');
  const [reasons, setReasons] = useState<string[]>(['']);
  const [touched, setTouched] = useState(false);
  const send = useCallback(
    (intentId: string, body: Omit<RecordDecisionBody, 'intent_id' | 'organization_id'>) =>
      recordAdmissionsDecision(packet.application_id, {
        ...body, intent_id: intentId, organization_id: organizationId,
      }),
    [packet.application_id, organizationId],
  );
  const intent = useAdmissionsIntent(send);
  const cleaned = reasons.map((r) => r.trim()).filter((r) => r.length > 0);
  const reasonsMissing = cleaned.length === 0;

  const submit = async () => {
    setTouched(true);
    if (!outcome || reasonsMissing) return;
    const saved = await intent.submit({
      outcome,
      reasons: cleaned,
      base_versions: { application_version: packet.application_version },
    });
    if (saved) onSaved();
  };

  const stale = intent.error?.kind === 'stale';
  const decision = intent.result;
  const noticeFailed = !!decision && /FAIL/i.test(decision.notice_state);

  return (
    <Box component="section" aria-labelledby="admissions-decision-heading">
      <Typography id="admissions-decision-heading" variant="h5" component="h2" gutterBottom>
        Record decision
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Deciding on version {packet.application_version}. A decision is not an offer and not enrolment.
      </Typography>
      <FormControl required error={touched && !outcome} sx={{ mb: 2 }}>
        <FormLabel id="admissions-outcome">Outcome</FormLabel>
        <RadioGroup
          aria-labelledby="admissions-outcome"
          value={outcome}
          onChange={(e) => setOutcome(e.target.value as 'ADMIT' | 'REJECT')}
        >
          <FormControlLabel value="ADMIT" control={<Radio />} label="Admit (an offer is a separate step)" />
          <FormControlLabel value="REJECT" control={<Radio />} label="Reject" />
        </RadioGroup>
      </FormControl>
      <Stack spacing={2} sx={{ mb: 2 }} role="group" aria-labelledby="admissions-reasons-label">
        <Typography id="admissions-reasons-label" component="p">Reasons (required)</Typography>
        {reasons.map((reason, index) => (
          <Stack key={index} direction="row" spacing={1} alignItems="flex-start">
            <TextField
              label={`Reason ${index + 1}`}
              value={reason}
              multiline
              fullWidth
              required={index === 0}
              slotProps={{ htmlInput: { maxLength: MAX_REASON_LENGTH } }}
              error={touched && reasonsMissing && index === 0}
              helperText={touched && reasonsMissing && index === 0 ? ADMISSIONS_MESSAGES.reasonsRequired : undefined}
              onChange={(e) => setReasons((all) => all.map((r, i) => (i === index ? e.target.value : r)))}
            />
            {reasons.length > 1 ? (
              <Button
                onClick={() => setReasons((all) => all.filter((_, i) => i !== index))}
                aria-label={`Remove reason ${index + 1}`}
                sx={admissionsTargetSx}
              >
                Remove
              </Button>
            ) : null}
          </Stack>
        ))}
        <Box>
          <Button
            onClick={() => setReasons((all) => [...all, ''])}
            disabled={reasons.length >= MAX_REASONS}
            sx={admissionsTargetSx}
          >
            Add another reason
          </Button>
        </Box>
      </Stack>
      <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy || stale} sx={admissionsTargetSx}>
        {intent.busy ? 'Saving…' : 'Record decision'}
      </Button>
      {stale ? (
        <Alert
          severity="error"
          role="alert"
          sx={{ mt: 2 }}
          data-testid="admissions-stale-base"
          action={<Button color="inherit" onClick={() => { intent.discard(); onSaved(); }} sx={admissionsTargetSx}>Reload packet</Button>}
        >
          {intent.error?.message}
        </Alert>
      ) : (
        <MutationOutcome
          status={intent.status}
          error={intent.error}
          successText={
            decision
              ? `Decision ${decision.decision_version} recorded: ${decision.outcome}. Not an offer and not enrolment.`
              : 'Decision recorded.'
          }
          onRetry={() => void intent.retry()}
          onDiscard={intent.discard}
        />
      )}
      {noticeFailed ? <Alert severity="warning" sx={{ mt: 2 }}>{ADMISSIONS_MESSAGES.notificationFailed}</Alert> : null}
    </Box>
  );
}
