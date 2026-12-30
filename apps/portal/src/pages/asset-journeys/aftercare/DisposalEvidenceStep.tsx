/**
 * US-58.4 step 3: method evidence reference and accounting reconciliation.
 * The server makes the asset DISPOSED (terminal for availability) only here.
 */
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AFTERCARE_CURRENCY_PATTERN,
  AFTERCARE_MONEY_PATTERN,
  DISPOSAL_METHODS,
  completeDisposal,
  type DisposalEvidenceRecord,
  type DisposalMethod,
} from '@/lib/api/asset-journeys-aftercare';
import { MutationOutcome } from './AftercareStates';
import { useStableIntent } from './AftercareStates.helpers';
import { DISPOSAL_METHOD_LABEL, type DisposalContext } from './disposal-context';

export function DisposalEvidenceStep({
  organizationId,
  disposal,
  onCompleted,
}: {
  organizationId: string;
  disposal: DisposalContext;
  onCompleted: (record: DisposalEvidenceRecord) => void;
}) {
  const [evidenceKind, setKind] = useState<DisposalMethod | ''>(disposal.method ?? '');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [accountingRef, setAccountingRef] = useState('');
  const [proceedsAmount, setAmount] = useState('');
  const [proceedsCurrency, setCurrency] = useState('');
  useEffect(() => {
    if (disposal.method) setKind(disposal.method);
  }, [disposal.method]);

  const inputs = { id: disposal.id, evidenceKind, evidenceRef, accountingRef, proceedsAmount, proceedsCurrency };
  const { intentId, renew } = useStableIntent(JSON.stringify(inputs));
  const mutation = useMutation({
    mutationFn: () =>
      completeDisposal(disposal.id, {
        organizationId,
        intent_id: intentId,
        evidenceKind: evidenceKind as DisposalMethod,
        evidenceRef: evidenceRef.trim(),
        accountingRef: accountingRef.trim(),
        ...(proceedsAmount ? { proceedsAmount, proceedsCurrency } : {}),
      }),
    onSuccess: (record) => {
      renew();
      onCompleted(record);
    },
  });

  // Proceeds are optional, but an amount always carries its own currency.
  const proceedsValid =
    (proceedsAmount === '' && proceedsCurrency === '') ||
    (AFTERCARE_MONEY_PATTERN.test(proceedsAmount) && AFTERCARE_CURRENCY_PATTERN.test(proceedsCurrency));
  const awaiting = disposal.state === null || disposal.state === 'APPROVED';
  const valid =
    awaiting && evidenceKind !== '' && evidenceRef.trim().length > 0 && accountingRef.trim().length > 0 && proceedsValid;

  return (
    <Box
      component="form"
      aria-labelledby="asj-disp-evidence"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) mutation.mutate();
      }}
      sx={{ display: 'grid', gap: 2 }}
    >
      <Typography id="asj-disp-evidence" variant="h6" component="h3">
        Evidence and accounting reconciliation
      </Typography>
      {!awaiting ? (
        <Typography variant="body2" color="text.secondary">
          Evidence is recorded only after an independent approval.
        </Typography>
      ) : null}
      <TextField
        select
        label="Evidence of"
        value={evidenceKind}
        onChange={(e) => setKind(e.target.value as DisposalMethod)}
        disabled={!!disposal.method}
        helperText="Must match the approved disposal method."
        required
      >
        {DISPOSAL_METHODS.map((m) => (
          <MenuItem key={m} value={m}>
            {DISPOSAL_METHOD_LABEL[m]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Evidence reference"
        value={evidenceRef}
        onChange={(e) => setEvidenceRef(e.target.value)}
        helperText="Transfer, sale, donation or destruction evidence."
        inputProps={{ maxLength: 200 }}
        required
      />
      <TextField
        label="Accounting reconciliation reference"
        value={accountingRef}
        onChange={(e) => setAccountingRef(e.target.value)}
        inputProps={{ maxLength: 200 }}
        required
      />
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField
          label="Proceeds amount (optional)"
          value={proceedsAmount}
          onChange={(e) => setAmount(e.target.value.trim())}
          error={!proceedsValid && proceedsAmount !== ''}
          inputProps={{ inputMode: 'decimal' }}
        />
        <TextField
          label="Proceeds currency"
          value={proceedsCurrency}
          onChange={(e) => setCurrency(e.target.value.toUpperCase().slice(0, 3))}
          error={!proceedsValid}
          helperText={!proceedsValid ? 'An amount needs its ISO-4217 currency.' : ' '}
        />
      </Box>
      <MutationOutcome error={mutation.error} />
      <Box>
        <Button type="submit" variant="contained" color="error" disabled={!valid || mutation.isPending} sx={{ minHeight: 44 }}>
          {mutation.isPending ? 'Recording…' : 'Record evidence and dispose'}
        </Button>
      </Box>
    </Box>
  );
}
