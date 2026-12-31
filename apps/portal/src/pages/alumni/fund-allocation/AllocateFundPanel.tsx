// FR-005 / FR-006: allocate an exact settled amount to an approved restricted
// fund. Exact decimal text in, minor-unit text on the wire; one currency only.

import { useEffect, useId, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { isAbsentOutcome } from '@/lib/api/alumni-onboarding';
import {
  allocateRestrictedFund,
  decimalToMinorUnits,
  formatAllocationMoney,
  type RestrictedFundAllocation,
} from '@/lib/api/fund-allocations';
import { AlumniOutcomeAlert, AlumniSuccessAlert } from './AlumniOutcomeAlert';
import { TOUCH_TARGET_SX } from './AlumniOutcomeAlert.helpers';
import { useAlumniMutation } from './useAlumniMutation';
import {
  FUND_ALLOCATION_CODE_MESSAGES,
  type FundAllocationFundOption,
  type FundAllocationSettlement,
} from './types';

interface AllocatePayload {
  fund: FundAllocationFundOption;
  amountMinor: string;
}

export interface AllocateFundPanelProps {
  organizationId: string;
  settlement: FundAllocationSettlement;
  funds: FundAllocationFundOption[];
  onAllocated?: (allocation: RestrictedFundAllocation) => void;
  onCorrect?: (allocation: RestrictedFundAllocation) => void;
  onPendingChange?: (pending: boolean) => void;
}

export function AllocateFundPanel({ organizationId, settlement, funds, onAllocated, onCorrect, onPendingChange }: AllocateFundPanelProps) {
  const fieldId = useId();
  const [fundId, setFundId] = useState('');
  const [amount, setAmount] = useState('');
  const [touched, setTouched] = useState(false);
  const mutation = useAlumniMutation<AllocatePayload, RestrictedFundAllocation>((payload, identity) =>
    allocateRestrictedFund(
      {
        organizationId,
        settlementId: settlement.id,
        contributionFamilyId: settlement.contributionFamilyId,
        fundId: payload.fund.id,
        fundVersion: payload.fund.version,
        purposeRef: payload.fund.purposeRef,
        currency: settlement.currency,
        amountMinor: payload.amountMinor,
      },
      identity,
    ).then((allocation) => {
      onAllocated?.(allocation);
      return allocation;
    }),
  );
  const { state } = mutation;
  const fund = funds.find((option) => option.id === fundId) ?? null;
  const amountMinor = useMemo(() => decimalToMinorUnits(amount, settlement.currency), [amount, settlement.currency]);
  const amountError = touched && amountMinor === null
    ? `Enter an exact positive amount in ${settlement.currency}, for example 4000.00.`
    : '';
  const locked = state.phase === 'sending' || (state.phase === 'failed' && state.outcome.kind === 'indeterminate');
  useEffect(() => onPendingChange?.(locked), [locked, onPendingChange]);
  // Denied means absent: a disabled operation or missing capability removes the action.
  const absent = state.phase === 'failed' && isAbsentOutcome(state.outcome);
  const canSubmit = !!fund && amountMinor !== null && !locked && state.phase !== 'done';

  const onSubmit = () => {
    setTouched(true);
    if (!fund || amountMinor === null) return;
    void mutation.submit({ fund, amountMinor });
  };

  if (state.phase === 'done') {
    const allocation = state.result;
    return (
      <AlumniSuccessAlert title="Allocation recorded">
        {formatAllocationMoney(allocation.amount_minor, allocation.currency)} allocated to{' '}
        {funds.find((option) => option.id === allocation.fund_id)?.label ?? 'the selected fund'}.
        {onCorrect ? (
          <Box sx={{ mt: 1 }}>
            <Button variant="outlined" onClick={() => onCorrect(allocation)} sx={TOUCH_TARGET_SX}>
              Correct this allocation
            </Button>
          </Box>
        ) : null}
      </AlumniSuccessAlert>
    );
  }

  return (
    <Box component="form" noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography variant="body2" color="text.secondary">Settled amount</Typography>
        <Typography variant="h6" component="p">{formatAllocationMoney(settlement.settledMinor, settlement.currency)}</Typography>
        <Typography variant="body2" color="text.secondary">
          {settlement.remainingMinor
            ? `${formatAllocationMoney(settlement.remainingMinor, settlement.currency)} was unallocated when listed. `
            : ''}
          The server checks what is left when you allocate.
        </Typography>
      </Box>
      <TextField
        select
        id={`${fieldId}-fund`}
        label="Restricted fund and purpose"
        value={fundId}
        onChange={(event) => setFundId(event.target.value)}
        disabled={locked}
        required
        helperText={fund ? `Purpose: ${fund.purposeLabel}` : 'Only approved restricted funds are listed.'}
        slotProps={{ select: { MenuProps: { disablePortal: false } } }}
      >
        {funds.map((option) => (
          <MenuItem key={option.id} value={option.id} disabled={option.currency !== settlement.currency} sx={TOUCH_TARGET_SX}>
            {option.label} ({option.purposeLabel}, {option.currency})
            {option.currency !== settlement.currency ? ' - different currency' : ''}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        id={`${fieldId}-amount`}
        label={`Amount (${settlement.currency})`}
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        onBlur={() => setTouched(true)}
        disabled={locked}
        required
        error={!!amountError}
        helperText={amountError || 'Exact amount; no rounding is applied.'}
        inputProps={{ autoComplete: 'off', spellCheck: false, inputMode: 'decimal' }}
      />
      {state.phase === 'failed' ? (
        <AlumniOutcomeAlert
          outcome={state.outcome}
          codeMessages={FUND_ALLOCATION_CODE_MESSAGES}
          onReconcile={() => void mutation.reconcile()}
        >
          {state.outcome.kind === 'conflict' && mutation.lastPayload ? (
            <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2 }}>
              <dt>Your version</dt>
              <dd style={{ margin: 0 }}>
                {formatAllocationMoney(mutation.lastPayload.amountMinor, settlement.currency)} to {mutation.lastPayload.fund.label} (fund version {mutation.lastPayload.fund.version})
              </dd>
              <dt>Server version</dt>
              <dd style={{ margin: 0 }}>
                Changed by another allocation or refund. The server did not report the new headroom or who changed it in this release.
              </dd>
            </Box>
          ) : null}
        </AlumniOutcomeAlert>
      ) : null}
      {absent ? null : (
        <Button type="submit" variant="contained" disabled={!canSubmit} sx={TOUCH_TARGET_SX}>
          {state.phase === 'sending' ? 'Allocating…' : 'Allocate'}
        </Button>
      )}
    </Box>
  );
}
