/**
 * US-58.4 step 4: forward correction, and a reversal action that is shown
 * only when the server reports the reversal preconditions pass. Otherwise the
 * screen explains why only a forward correction is available.
 */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AFTERCARE_CURRENCY_PATTERN,
  AFTERCARE_MONEY_PATTERN,
  DISPOSAL_METHODS,
  IRREVERSIBLE_DISPOSAL_METHODS,
  canOfferReversal,
  correctDisposal,
  reverseDisposal,
  type DisposalCorrectionRecord,
  type DisposalMethod,
} from '@/lib/api/asset-journeys-aftercare';
import { MutationOutcome } from './AftercareStates';
import { useStableIntent } from './AftercareStates.helpers';
import { DISPOSAL_METHOD_LABEL, type DisposalContext } from './disposal-context';

type Mode = 'FORWARD' | 'REVERSAL';

export function DisposalCorrectionStep({
  organizationId,
  disposal,
  onAppended,
}: {
  organizationId: string;
  disposal: DisposalContext;
  onAppended: (record: DisposalCorrectionRecord) => void;
}) {
  const reversalAllowed =
    disposal.state !== null &&
    canOfferReversal({ state: disposal.state, reversal_preconditions: disposal.reversalPreconditions });
  const [mode, setMode] = useState<Mode>('FORWARD');
  const [classification, setClassification] = useState<DisposalMethod | ''>('');
  const [valueAmount, setValueAmount] = useState('');
  const [valueCurrency, setValueCurrency] = useState('');
  const [verificationRef, setVerificationRef] = useState('');
  const [accountingRef, setAccountingRef] = useState('');
  const [reason, setReason] = useState('');

  const inputs = { mode, classification, valueAmount, valueCurrency, verificationRef, accountingRef, reason };
  const { intentId, renew } = useStableIntent(`${disposal.id}:${JSON.stringify(inputs)}`);
  const base = { organizationId, intent_id: intentId, accountingRef: accountingRef.trim(), reason: reason.trim() };
  const mutation = useMutation({
    mutationFn: () =>
      mode === 'REVERSAL' && reversalAllowed
        ? reverseDisposal(disposal.id, { ...base, custodyRecoverable: true, custodyVerificationRef: verificationRef.trim() })
        : correctDisposal(disposal.id, {
            ...base,
            ...(classification ? { classification } : {}),
            ...(valueAmount ? { valueAmount, valueCurrency } : {}),
          }),
    onSuccess: (record) => {
      renew();
      onAppended(record);
    },
  });

  const valueValid =
    (valueAmount === '' && valueCurrency === '') ||
    (AFTERCARE_MONEY_PATTERN.test(valueAmount) && AFTERCARE_CURRENCY_PATTERN.test(valueCurrency));
  const common = accountingRef.trim().length > 0 && reason.trim().length > 0;
  const valid =
    mode === 'REVERSAL'
      ? reversalAllowed && common && verificationRef.trim().length > 0
      : common && valueValid && (classification !== '' || valueAmount !== '');
  const irreversible = !!disposal.method && IRREVERSIBLE_DISPOSAL_METHODS.includes(disposal.method);

  return (
    <Box
      component="form"
      aria-labelledby="asj-disp-correct"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) mutation.mutate();
      }}
      sx={{ display: 'grid', gap: 2 }}
    >
      <Typography id="asj-disp-correct" variant="h6" component="h3">
        Corrections
      </Typography>
      {reversalAllowed ? (
        <TextField select label="Action" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
          <MenuItem value="FORWARD">Forward correction</MenuItem>
          <MenuItem value="REVERSAL">Reverse mistaken disposal</MenuItem>
        </TextField>
      ) : (
        <Alert severity="info" role="note">
          Only a forward correction is available.{' '}
          {irreversible
            ? 'This asset was destroyed or sold, so it cannot return; the disposal stays in place and the asset stays unavailable.'
            : 'A reversal is offered only when the server confirms the disposal was entered by mistake and current custody is verifiably recoverable.'}{' '}
          A forward correction appends the corrected classification or value with its accounting
          reference and keeps every original fact.
        </Alert>
      )}
      {mode === 'REVERSAL' && reversalAllowed ? (
        <TextField
          label="Custody verification reference"
          value={verificationRef}
          onChange={(e) => setVerificationRef(e.target.value)}
          inputProps={{ maxLength: 200 }}
          required
        />
      ) : (
        <>
          <TextField
            select
            label="Corrected classification (optional)"
            value={classification}
            onChange={(e) => setClassification(e.target.value as DisposalMethod | '')}
          >
            <MenuItem value="">No change</MenuItem>
            {DISPOSAL_METHODS.map((m) => (
              <MenuItem key={m} value={m}>
                {DISPOSAL_METHOD_LABEL[m]}
              </MenuItem>
            ))}
          </TextField>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              label="Corrected value (optional)"
              value={valueAmount}
              onChange={(e) => setValueAmount(e.target.value.trim())}
              inputProps={{ inputMode: 'decimal' }}
            />
            <TextField
              label="Value currency"
              value={valueCurrency}
              onChange={(e) => setValueCurrency(e.target.value.toUpperCase().slice(0, 3))}
              error={!valueValid}
              helperText={!valueValid ? 'A value needs its ISO-4217 currency.' : ' '}
            />
          </Box>
        </>
      )}
      <TextField
        label="Accounting reference"
        value={accountingRef}
        onChange={(e) => setAccountingRef(e.target.value)}
        inputProps={{ maxLength: 200 }}
        required
      />
      <TextField
        label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        multiline
        minRows={2}
        inputProps={{ maxLength: 1000 }}
        required
      />
      <MutationOutcome error={mutation.error} />
      <Box>
        <Button type="submit" variant="contained" disabled={!valid || mutation.isPending} sx={{ minHeight: 44 }}>
          {mode === 'REVERSAL' && reversalAllowed ? 'Reverse disposal' : 'Forward correction'}
        </Button>
      </Box>
    </Box>
  );
}
