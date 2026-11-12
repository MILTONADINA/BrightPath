/**
 * Stage forms of the transfer saga (FR-011): source decision, destination decision, handover
 * step and compensation. Each submit is one request under one intent id; a request that got
 * no answer is resent unchanged (see useIntentAction). Nothing is queued while offline.
 */
import { useId, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  TRANSFER_REF_PATTERN,
  compensateTransfer,
  recordDestinationDecision,
  recordHandoverStep,
  recordSourceDecision,
  type TransferDecision,
  type TransferHandoverStep,
  type TransferSaga,
} from '@/lib/api/learner-membership/transfers';
import { TransferFailureView, TransferHeldRequestNotice } from './TransferStateViews';
import { useIntentAction } from './useTransferRequest';

export const TRANSFER_REF_HELP =
  'Letters, digits and . _ : / - only, starting with a letter or digit, at most 200 characters.';

interface StageInput { choice: string; reference: string }
interface Choice { value: string; label: string }

interface StageActionFormProps {
  title: string;
  description?: string;
  choiceLabel?: string;
  choices?: Choice[];
  referenceLabel: string;
  confirmLabel?: string;
  submitLabel: string;
  online: boolean;
  send: (input: StageInput, intentId: string) => Promise<TransferSaga>;
  onDone: (saga: TransferSaga) => void;
  onReload: () => void;
}

function StageActionForm(props: StageActionFormProps) {
  const { title, description, choiceLabel, choices, referenceLabel, confirmLabel, submitLabel, online } = props;
  const headingId = useId();
  const [choice, setChoice] = useState('');
  const [reference, setReference] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<{ choice?: string; reference?: string; confirm?: string }>({});
  const action = useIntentAction(props.send, props.onDone);
  const frozen = action.locked || action.status === 'sending';

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (action.locked) {
      void action.retry();
      return;
    }
    const next: typeof errors = {};
    if (choices && !choices.some((option) => option.value === choice)) next.choice = 'Choose one option.';
    if (!TRANSFER_REF_PATTERN.test(reference.trim())) next.reference = `Enter a valid reference. ${TRANSFER_REF_HELP}`;
    if (confirmLabel && !confirmed) next.confirm = 'Confirm this before continuing.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    void action.submit({ choice, reference: reference.trim() });
  };

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby={headingId} sx={{ display: 'grid', gap: 2, maxWidth: 640 }}>
      <Typography id={headingId} variant="h6" component="h3">{title}</Typography>
      {description ? <Typography variant="body2">{description}</Typography> : null}
      {choices ? (
        <FormControl component="fieldset" error={Boolean(errors.choice)} disabled={frozen}>
          <FormLabel component="legend">{choiceLabel}</FormLabel>
          <RadioGroup value={choice} onChange={(event) => setChoice(event.target.value)}>
            {choices.map((option) => (
              <FormControlLabel key={option.value} value={option.value} control={<Radio />} label={option.label} />
            ))}
          </RadioGroup>
          {errors.choice ? <FormHelperText role="alert">{errors.choice}</FormHelperText> : null}
        </FormControl>
      ) : null}
      <TextField
        label={referenceLabel}
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        required
        disabled={frozen}
        error={Boolean(errors.reference)}
        helperText={errors.reference ?? TRANSFER_REF_HELP}
        slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }}
      />
      {confirmLabel ? (
        <FormControl error={Boolean(errors.confirm)} disabled={frozen}>
          <FormControlLabel
            control={<Checkbox checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />}
            label={confirmLabel}
          />
          {errors.confirm ? <FormHelperText role="alert">{errors.confirm}</FormHelperText> : null}
        </FormControl>
      ) : null}
      {action.failure ? (
        <TransferFailureView
          failure={action.failure}
          onRetry={action.locked ? () => void action.retry() : action.failure.kind === 'conflict' ? props.onReload : undefined}
          retryLabel={action.locked ? 'Retry the same request' : 'Reload transfer'}
          onDiscard={action.locked ? action.discard : undefined}
        />
      ) : null}
      {action.locked ? <TransferHeldRequestNotice /> : null}
      <Box>
        <Button type="submit" variant="contained" disabled={!online || action.status === 'sending'}>
          {action.status === 'sending' ? 'Sending…' : action.locked ? 'Retry the same request' : submitLabel}
        </Button>
        {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
      </Box>
    </Box>
  );
}

const DECISION_LABELS: Record<TransferDecision, string> = { approve: 'Approve', refuse: 'Refuse' };
const STEP_LABELS: Record<TransferHandoverStep, string> = {
  effective: 'The handover is effective',
  destination_enrolled: 'The destination enrolled the learner',
  destination_failed: 'The destination enrolment failed',
};

interface CommonProps {
  sagaId: string;
  online: boolean;
  onDone: (saga: TransferSaga) => void;
  onReload: () => void;
}

export function TransferDecisionForm(
  props: CommonProps & { side: 'source' | 'destination'; allowed: TransferDecision[] },
) {
  const { sagaId, side, allowed, ...rest } = props;
  const record = side === 'source' ? recordSourceDecision : recordDestinationDecision;
  return (
    <StageActionForm
      {...rest}
      title={side === 'source' ? 'Record the source decision' : 'Record the destination decision'}
      description={
        allowed.length === 1 && allowed[0] === 'refuse'
          ? 'A reconciliation case is open, so this record can be refused here but not accepted.'
          : 'The source and destination decisions are separate records. A decision grants no learner access.'
      }
      choiceLabel="Decision"
      choices={allowed.map((value) => ({ value, label: DECISION_LABELS[value] }))}
      referenceLabel="Decision evidence reference"
      submitLabel="Record decision"
      send={(input, intentId) =>
        record(sagaId, { decision: input.choice as TransferDecision, evidence_ref: input.reference }, intentId)
      }
    />
  );
}

export function TransferHandoverStepForm(props: CommonProps & { steps: TransferHandoverStep[] }) {
  const { sagaId, steps, ...rest } = props;
  return (
    <StageActionForm
      {...rest}
      title="Record a handover step"
      description="A transfer is complete only after the effective handover and the destination enrolment are both recorded."
      choiceLabel="Handover step"
      choices={steps.map((value) => ({ value, label: STEP_LABELS[value] }))}
      referenceLabel="Handover evidence reference"
      submitLabel="Record handover step"
      send={(input, intentId) =>
        recordHandoverStep(sagaId, { step: input.choice as TransferHandoverStep, evidence_ref: input.reference }, intentId)
      }
    />
  );
}

export function TransferCompensationForm(props: CommonProps) {
  const { sagaId, ...rest } = props;
  return (
    <StageActionForm
      {...rest}
      title="Compensate this transfer"
      description="Compensation stops the transfer and is added to its record. Source history is never erased."
      referenceLabel="Compensation evidence reference"
      confirmLabel="I understand that compensation stops this transfer and cannot be undone."
      submitLabel="Record compensation"
      send={(input, intentId) => compensateTransfer(sagaId, { evidence_ref: input.reference }, intentId)}
    />
  );
}
