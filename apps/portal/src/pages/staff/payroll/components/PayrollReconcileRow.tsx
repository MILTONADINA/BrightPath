/**
 * One reconcilable payment (US-29.5, FR-017). The user records SETTLED or
 * RETURNED only by citing a provider evidence id; there is no "mark paid" and
 * no resend. One intent id per reconciliation: a lost or unknown outcome keeps
 * the id AND locks the fields, so a retry is the identical request and can
 * only replay, never record a second fact. A coded refusal (no matching
 * evidence, step-up, denied) renews the id for the next, different attempt.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Paper from '@mui/material/Paper';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { usePayrollCopy, type PayrollCopyKey } from '../payrollCopy';
import { keepsIntent, parsePayrollError, type PayrollError } from '../payrollErrors';
import { usePayrollIntent } from '../payrollHooks';
import {
  PAYROLL_EVIDENCE_ID_PATTERN,
  PAYROLL_RECONCILE_OUTCOMES,
  recordPayrollReconciliation,
  type PayrollReconcileOutcome,
  type PayrollReconciliationResponse,
  type PayrollRecoveryInstruction,
} from '../payrollReconcileApi';
import { PayrollRefusal } from './PayrollInputErrors';
import { PayrollPaymentStateChip } from './PayrollPaymentBoard';
import { paymentStateLabelKey } from './PayrollPaymentBoard.helpers';
import { PayrollErrorState, PayrollMoney } from './PayrollStates';
import { PAYROLL_RECONCILABLE_STATES } from './PayrollReconcileRow.helpers';

/** States the panel may reconcile from evidence; UNRESOLVED is listed but never recordable. */

export function PayrollReconcileRow(props: {
  runId: string;
  instruction: PayrollRecoveryInstruction;
  onRecorded: (response: PayrollReconciliationResponse) => void;
}) {
  const { runId, instruction, onRecorded } = props;
  const t = usePayrollCopy();
  const { intentId, renew } = usePayrollIntent();
  const [evidenceId, setEvidenceId] = useState('');
  const [outcome, setOutcome] = useState<PayrollReconcileOutcome>('SETTLED');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<PayrollError | null>(null);
  const [result, setResult] = useState<PayrollReconciliationResponse | null>(null);
  const recordable = PAYROLL_RECONCILABLE_STATES.includes(instruction.state);
  const evidence = evidenceId.trim();
  const evidenceValid = PAYROLL_EVIDENCE_ID_PATTERN.test(evidence);
  const fieldId = `payroll-evidence-${instruction.instructionId}`;

  const submit = async () => {
    setTouched(true);
    if (!evidenceValid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await recordPayrollReconciliation({
        reconciliationId: intentId,
        runId,
        instructionId: instruction.instructionId,
        providerEvidenceId: evidence,
        outcome,
      });
      renew();
      setLocked(false);
      setResult(response);
      onRecorded(response);
    } catch (err) {
      const parsed = parsePayrollError(err, navigator.onLine);
      // Lost/unknown outcome: same id, same body on retry (never a second fact).
      if (keepsIntent(parsed)) {
        setLocked(true);
      } else {
        renew();
        setLocked(false);
      }
      setError(parsed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper
      variant="outlined"
      component="li"
      sx={{ p: 2, listStyle: 'none' }}
      data-testid="payroll-reconcile-row"
      data-instruction={instruction.instructionId}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 1 }}>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {t('payroll.reconcile.col.employee')}: {instruction.employeeId}
        </Typography>
        <Typography variant="body2" data-testid="payroll-reconcile-amount">
          {t('payroll.reconcile.col.amount')}: <PayrollMoney amount={instruction.amount} currency={instruction.currency} />
        </Typography>
        <PayrollPaymentStateChip state={instruction.state} />
      </Box>
      {!recordable ? (
        <Alert severity="warning" data-testid="payroll-reconcile-unresolved">{t('payroll.reconcile.unresolvedNote')}</Alert>
      ) : (
        <Box
          component="form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          sx={{ display: 'grid', gap: 1.5, maxWidth: 560 }}
        >
          <TextField
            id={fieldId}
            label={t('payroll.reconcile.evidence')}
            value={evidenceId}
            onChange={(event) => setEvidenceId(event.target.value)}
            onBlur={() => setTouched(true)}
            disabled={locked || busy}
            required
            size="small"
            inputProps={{ maxLength: 128, 'data-testid': 'payroll-reconcile-evidence' }}
            error={touched && !evidenceValid}
            helperText={touched && !evidenceValid ? t('payroll.reconcile.evidenceInvalid') : t('payroll.reconcile.evidenceHelp')}
          />
          <FormControl disabled={locked || busy}>
            <FormLabel id={`${fieldId}-outcome`}>{t('payroll.reconcile.outcome')}</FormLabel>
            <RadioGroup
              row
              aria-labelledby={`${fieldId}-outcome`}
              value={outcome}
              onChange={(event) => setOutcome(event.target.value as PayrollReconcileOutcome)}
            >
              {PAYROLL_RECONCILE_OUTCOMES.map((value) => (
                <FormControlLabel
                  key={value}
                  value={value}
                  control={<Radio />}
                  label={t(`payroll.reconcile.outcome.${value}` as PayrollCopyKey)}
                />
              ))}
            </RadioGroup>
          </FormControl>
          <Box>
            <Button type="submit" variant="contained" disabled={busy || (touched && !evidenceValid)}>
              {locked ? t('payroll.reconcile.retry') : t('payroll.reconcile.submit')}
            </Button>
          </Box>
        </Box>
      )}
      <Box aria-live="polite" sx={{ mt: error || result ? 1.5 : 0 }}>
        {locked ? (
          <Alert severity="warning" sx={{ mb: 1 }} data-testid="payroll-reconcile-pending">
            {t('payroll.reconcile.pending')}
          </Alert>
        ) : null}
        {error ? (
          error.kind === 'input_invalid' ? <PayrollRefusal error={error} /> : <PayrollErrorState error={error} save />
        ) : null}
        {result ? (
          <Alert severity="info" data-testid="payroll-reconcile-result">
            {t(result.replay ? 'payroll.reconcile.replayed' : 'payroll.reconcile.recorded', {
              state: t(paymentStateLabelKey(result.state)),
            })}
          </Alert>
        ) : null}
      </Box>
    </Paper>
  );
}
