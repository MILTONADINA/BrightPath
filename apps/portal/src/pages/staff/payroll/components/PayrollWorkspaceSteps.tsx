/**
 * Step bodies for the run workspace (feature 29). Each effectful step holds
 * one intent id for the user's action and reuses it on retry. Payment
 * initiation is a separately admitted provider operation (FR-015) and stays
 * behind its own off-by-default flag; reconciliation recording cites provider
 * evidence and stays behind its own off-by-default flag (VITE_FF_PAYROLL_RECONCILE).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { usePayrollCopy } from '../payrollCopy';
import { keepsIntent, parsePayrollError, type PayrollError } from '../payrollErrors';
import { calculatePayrollRun, initiatePayrollPayment } from '../payrollApi';
import { isPayrollPaymentInitiateEnabled, isPayrollReconcileEnabled } from '../payrollGate';
import { usePayrollIntent, usePayrollPaymentSummary } from '../payrollHooks';
import type { PayrollCalculationResponse, PayrollRunDetail } from '../payrollTypes';
import { PayrollRefusal } from './PayrollInputErrors';
import { PayrollPaymentBoard } from './PayrollPaymentBoard';
import { PayrollReconcilePanel } from './PayrollReconcilePanel';
import { PayrollDigest, PayrollErrorState, PayrollLoading } from './PayrollStates';

export function FreezeStep({ run }: { run: PayrollRunDetail }) {
  const t = usePayrollCopy();
  const na = t('payroll.notAvailable');
  return (
    <Box sx={{ display: 'grid', gap: 0.75 }} data-testid="payroll-step-freeze">
      <Typography>{t('payroll.freeze.summary')}</Typography>
      <PayrollDigest label={t('payroll.runs.col.period')}
        value={run.periodStart && run.periodEnd ? `${run.periodStart} – ${run.periodEnd}` : na} />
      <PayrollDigest label={t('payroll.runs.col.status')} value={run.status} />
      <PayrollDigest label={t('payroll.runs.col.cohort')} value={String(run.memberCount)} />
      <PayrollDigest label={t('payroll.payslip.version')} value={String(run.version)} />
      <PayrollDigest label={t('payroll.hash.cohort')} value={run.cohortDigest} />
      <Alert severity="info" sx={{ mt: 1 }}>{t('payroll.runs.freezeUnavailable')}</Alert>
    </Box>
  );
}

/** Refusals that carry per-line detail render as US-29.1 lists; the rest as states. */
export function PayrollStepError({ error }: { error: PayrollError | null }) {
  if (!error) return null;
  if (error.kind === 'input_invalid' || error.kind === 'rule_set_unavailable') {
    return <PayrollRefusal error={error} />;
  }
  return <PayrollErrorState error={error} save />;
}

export function CalculateStep(props: {
  run: PayrollRunDetail;
  onCalculated: (response: PayrollCalculationResponse) => void;
}) {
  const { run, onCalculated } = props;
  const t = usePayrollCopy();
  const { intentId, renew } = usePayrollIntent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PayrollError | null>(null);
  const allowed = run.status === 'FROZEN' || run.status === 'CALCULATED';

  const calculate = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await calculatePayrollRun(run.runId, intentId);
      renew();
      onCalculated(response);
    } catch (err) {
      // After a refusal the inputs get fixed and Calculate is a new intent.
      const parsed = parsePayrollError(err, navigator.onLine);
      if (!keepsIntent(parsed)) renew();
      setError(parsed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box data-testid="payroll-step-calculate">
      <Typography variant="body2" sx={{ mb: 1.5 }}>{t('payroll.calculate.nonEffects')}</Typography>
      <Button variant="contained" disabled={!allowed || busy} onClick={() => void calculate()} sx={{ mb: 2 }}>
        {t('payroll.calculate.action')}
      </Button>
      {!allowed ? <Alert severity="info" sx={{ mb: 2 }}>{t('payroll.error.state')}</Alert> : null}
      <PayrollStepError error={error} />
    </Box>
  );
}

export function ApproveStep(props: {
  run: PayrollRunDetail;
  calculationDigest: string | null;
  approvedText: string | null;
  onOpen: () => void;
}) {
  const t = usePayrollCopy();
  return (
    <Box data-testid="payroll-step-approve">
      <Typography sx={{ mb: 1 }}>{t('payroll.approve.separation')}</Typography>
      <Box sx={{ display: 'grid', gap: 0.5, mb: 2 }}>
        <PayrollDigest label={t('payroll.hash.cohort')} value={props.run.cohortDigest} />
        <PayrollDigest label={t('payroll.hash.calculation')} value={props.calculationDigest} />
      </Box>
      {props.approvedText ? <Alert severity="success" sx={{ mb: 2 }}>{props.approvedText}</Alert> : null}
      {!props.calculationDigest ? (
        <Alert severity="info">{t('payroll.approve.notCalculated')}</Alert>
      ) : (
        <Button variant="contained" onClick={props.onOpen}>{t('payroll.approve.open')}</Button>
      )}
    </Box>
  );
}

export function PaymentStatusSection({ runId }: { runId: string }) {
  const summary = usePayrollPaymentSummary(runId);
  if (summary.isLoading) return <PayrollLoading rows={3} />;
  if (summary.isError) {
    return <PayrollErrorState error={parsePayrollError(summary.error, navigator.onLine)} onRetry={() => void summary.refetch()} />;
  }
  if (!summary.data) return null;
  return <PayrollPaymentBoard summary={summary.data} />;
}

export function PayStep({ runId }: { runId: string }) {
  const t = usePayrollCopy();
  const enabled = isPayrollPaymentInitiateEnabled();
  const { intentId, renew } = usePayrollIntent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PayrollError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const initiate = async () => {
    setBusy(true);
    setError(null);
    try {
      await initiatePayrollPayment(runId, intentId);
      renew();
      setRefreshKey((n) => n + 1);
    } catch (err) {
      // Keep the intent on a lost/unknown outcome: never pay twice (FR-016).
      const parsed = parsePayrollError(err, navigator.onLine);
      if (!keepsIntent(parsed)) renew();
      setError(parsed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box data-testid="payroll-step-pay">
      {enabled ? (
        <Button variant="contained" disabled={busy} onClick={() => void initiate()} sx={{ mb: 2 }}>
          {t('payroll.pay.action')}
        </Button>
      ) : (
        <Alert severity="info" sx={{ mb: 2 }} data-testid="payroll-pay-unavailable">{t('payroll.pay.unavailable')}</Alert>
      )}
      {error ? <Box sx={{ mb: 2 }}><PayrollErrorState error={error} save /></Box> : null}
      <PaymentStatusSection key={refreshKey} runId={runId} />
    </Box>
  );
}

/**
 * Reconcile (US-29.5, FR-017, FR-018). With the reconcile flag on, the panel
 * records SETTLED/RETURNED only from cited provider evidence; off, the step
 * keeps the unavailable notice and makes no reconciliation call. The payment
 * status board is shown in both cases.
 */
export function ReconcileStep({ runId }: { runId: string }) {
  const t = usePayrollCopy();
  const enabled = isPayrollReconcileEnabled();
  return (
    <Box data-testid="payroll-step-reconcile">
      {enabled ? (
        <PayrollReconcilePanel runId={runId} />
      ) : (
        <Alert severity="info" sx={{ mb: 2 }} data-testid="payroll-reconcile-unavailable">
          {t('payroll.reconcile.unavailable')}
        </Alert>
      )}
      <PaymentStatusSection runId={runId} />
    </Box>
  );
}
