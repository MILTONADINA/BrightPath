/**
 * Reconcile panel (US-29.5, FR-017, FR-018). Reads the restricted recovery
 * list (which survives staff exit and profile disable) and shows the run's
 * payments that are still being checked, accepted but not settled, or
 * unresolved. Each unresolved amount keeps its own currency; totals are per
 * currency and never added across currencies. A payment is recorded SETTLED
 * or RETURNED only by citing provider evidence; nothing here marks wages paid
 * or sends a payment again. Behind the deny-by-default reconcile flag: while
 * it is off the panel renders nothing and makes no call.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { usePayrollCopy } from '../payrollCopy';
import { parsePayrollError } from '../payrollErrors';
import { isPayrollReconcileEnabled } from '../payrollGate';
import { formatPayrollMoney, totalByCurrency } from '../payrollMoney';
import type { PayrollReconciliationResponse, PayrollRecoveryInstruction } from '../payrollReconcileApi';
import { usePayrollRecoveryInstructions } from '../payrollReconcileHooks';
import { paymentStateLabelKey } from './PayrollPaymentBoard.helpers';
import { PayrollReconcileRow } from './PayrollReconcileRow';
import { PAYROLL_RECONCILABLE_STATES } from './PayrollReconcileRow.helpers';
import {
  PayrollEmpty,
  PayrollErrorState,
  PayrollLoading,
  PayrollMoney,
  PayrollOffline,
} from './PayrollStates';
import { visuallyHidden } from './PayrollStates.helpers';

/** Listed states: recordable ones plus UNRESOLVED (shown, never recordable here). */
const LISTED_STATES: readonly string[] = [...PAYROLL_RECONCILABLE_STATES, 'UNRESOLVED'];

function unresolvedInstructions(items: PayrollRecoveryInstruction[]): PayrollRecoveryInstruction[] {
  return items.filter((item) => LISTED_STATES.includes(item.state));
}

function UnresolvedTotals({ items }: { items: PayrollRecoveryInstruction[] }) {
  const t = usePayrollCopy();
  const totals = totalByCurrency(items.map((item) => ({ amount: item.amount, currency: item.currency })));
  return (
    <Box component="section" aria-labelledby="payroll-reconcile-totals" sx={{ mb: 2 }}>
      <Typography id="payroll-reconcile-totals" variant="subtitle2" component="h3" sx={{ mb: 0.5 }}>
        {t('payroll.reconcile.totalsTitle')}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {totals.map((total) => (
          <li key={total.currency} data-testid={`payroll-reconcile-total-${total.currency}`}>
            <span aria-hidden="true"><PayrollMoney amount={total.amount} currency={total.currency} /></span>
            <Typography component="span" sx={visuallyHidden}>
              {t('payroll.reconcile.srTotal', {
                currency: total.currency,
                amount: formatPayrollMoney(total.amount, total.currency).text,
              })}
            </Typography>
          </li>
        ))}
      </Box>
    </Box>
  );
}

function ReconcileContent({ runId }: { runId: string }) {
  const t = usePayrollCopy();
  const online = useOnlineStatus();
  const query = usePayrollRecoveryInstructions(runId);
  const [notice, setNotice] = useState<PayrollReconciliationResponse | null>(null);

  if (!online) return <PayrollOffline />;
  if (query.isLoading) return <PayrollLoading rows={3} />;
  if (query.isError) {
    return (
      <PayrollErrorState
        error={parsePayrollError(query.error, navigator.onLine)}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const items = unresolvedInstructions(query.data?.instructions ?? []);

  return (
    <Box data-testid="payroll-reconcile-panel">
      <Typography variant="body2" sx={{ mb: 1 }}>{t('payroll.reconcile.intro')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('payroll.reconcile.restricted')}</Typography>
      {notice ? (
        <Alert severity="info" sx={{ mb: 2 }} data-testid="payroll-reconcile-notice" onClose={() => setNotice(null)}>
          {t(notice.replay ? 'payroll.reconcile.replayed' : 'payroll.reconcile.recorded', {
            state: t(paymentStateLabelKey(notice.state)),
          })}
        </Alert>
      ) : null}
      {items.length === 0 ? (
        <PayrollEmpty message={t('payroll.reconcile.empty')} />
      ) : (
        <>
          <UnresolvedTotals items={items} />
          <Box component="ul" sx={{ m: 0, p: 0, display: 'grid', gap: 1.5 }}>
            {items.map((item) => (
              <PayrollReconcileRow
                key={item.instructionId}
                runId={runId}
                instruction={item}
                onRecorded={(response) => {
                  setNotice(response);
                  void query.refetch();
                }}
              />
            ))}
          </Box>
        </>
      )}
      <Button variant="text" sx={{ mt: 2 }} onClick={() => void query.refetch()}>
        {t('payroll.reconcile.reload')}
      </Button>
    </Box>
  );
}

export function PayrollReconcilePanel({ runId }: { runId: string }) {
  const t = usePayrollCopy();
  if (!isPayrollReconcileEnabled()) return null;
  return (
    <Box component="section" aria-label={t('payroll.reconcile.title')} sx={{ mb: 3 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>{t('payroll.reconcile.title')}</Typography>
      <ReconcileContent runId={runId} />
    </Box>
  );
}
