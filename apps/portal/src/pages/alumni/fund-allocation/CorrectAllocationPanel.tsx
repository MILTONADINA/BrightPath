// FR-006: a correction appends a linked fact with a required reason. The
// original allocation and its restricted purpose stay attributable; nothing is
// edited in place.

import { useEffect, useId, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { isAbsentOutcome } from '@/lib/api/alumni-onboarding';
import {
  correctRestrictedFundAllocation,
  decimalToMinorUnits,
  formatAllocationMoney,
  type RestrictedFundAllocation,
} from '@/lib/api/fund-allocations';
import { AlumniOutcomeAlert, AlumniSuccessAlert } from './AlumniOutcomeAlert';
import { TOUCH_TARGET_SX } from './AlumniOutcomeAlert.helpers';
import { useAlumniMutation } from './useAlumniMutation';
import { FUND_ALLOCATION_CODE_MESSAGES, type FundAllocationTarget } from './types';

const REASON_MAX = 500;

interface CorrectionPayload {
  deltaMinor: string;
  reason: string;
}

export interface CorrectAllocationPanelProps {
  organizationId: string;
  allocation: FundAllocationTarget;
  onCorrected?: (correction: RestrictedFundAllocation) => void;
  onPendingChange?: (pending: boolean) => void;
}

export function CorrectAllocationPanel({ organizationId, allocation, onCorrected, onPendingChange }: CorrectAllocationPanelProps) {
  const fieldId = useId();
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const mutation = useAlumniMutation<CorrectionPayload, RestrictedFundAllocation>((payload, identity) =>
    correctRestrictedFundAllocation(
      { organizationId, allocationId: allocation.id, deltaMinor: payload.deltaMinor, reason: payload.reason },
      identity,
    ).then((correction) => {
      onCorrected?.(correction);
      return correction;
    }),
  );
  const { state } = mutation;
  const deltaMinor = useMemo(
    () => decimalToMinorUnits(delta, allocation.currency, { allowNegative: true }),
    [delta, allocation.currency],
  );
  const trimmedReason = reason.trim();
  const deltaError = touched && deltaMinor === null
    ? `Enter an exact non-zero change in ${allocation.currency}; use a minus sign to reduce, for example -500.00.`
    : '';
  const reasonError = touched && trimmedReason === '' ? 'A reason is required for every correction.' : '';
  const locked = state.phase === 'sending' || (state.phase === 'failed' && state.outcome.kind === 'indeterminate');
  useEffect(() => onPendingChange?.(locked), [locked, onPendingChange]);
  const absent = state.phase === 'failed' && isAbsentOutcome(state.outcome);

  const onSubmit = () => {
    setTouched(true);
    if (deltaMinor === null || trimmedReason === '' || trimmedReason.length > REASON_MAX) return;
    void mutation.submit({ deltaMinor, reason: trimmedReason });
  };

  if (state.phase === 'done') {
    return (
      <AlumniSuccessAlert title="Correction appended">
        A linked correction of {formatAllocationMoney(state.result.amount_minor, state.result.currency)} was added.
        The original allocation and its restricted purpose remain on record.
      </AlumniSuccessAlert>
    );
  }

  return (
    <Box component="form" noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography variant="body2" color="text.secondary">Original allocation</Typography>
        <Typography variant="h6" component="p">{formatAllocationMoney(allocation.amountMinor, allocation.currency)}</Typography>
        <Typography variant="body2" color="text.secondary">
          A correction is added as a new linked record. The original is never changed.
        </Typography>
      </Box>
      <TextField
        id={`${fieldId}-delta`}
        label={`Change (${allocation.currency})`}
        value={delta}
        onChange={(event) => setDelta(event.target.value)}
        onBlur={() => setTouched(true)}
        disabled={locked}
        required
        error={!!deltaError}
        helperText={deltaError || 'Exact signed amount; no rounding is applied.'}
        inputProps={{ autoComplete: 'off', spellCheck: false, inputMode: 'decimal' }}
      />
      <TextField
        id={`${fieldId}-reason`}
        label="Reason for correction"
        value={reason}
        onChange={(event) => setReason(event.target.value.slice(0, REASON_MAX))}
        onBlur={() => setTouched(true)}
        disabled={locked}
        required
        multiline
        minRows={2}
        error={!!reasonError}
        helperText={reasonError || `${reason.length}/${REASON_MAX} characters`}
      />
      {state.phase === 'failed' ? (
        <AlumniOutcomeAlert
          outcome={state.outcome}
          codeMessages={FUND_ALLOCATION_CODE_MESSAGES}
          onReconcile={() => void mutation.reconcile()}
        />
      ) : null}
      {absent ? null : (
        <Button type="submit" variant="contained" disabled={locked} sx={TOUCH_TARGET_SX}>
          {state.phase === 'sending' ? 'Appending…' : 'Append correction'}
        </Button>
      )}
    </Box>
  );
}
