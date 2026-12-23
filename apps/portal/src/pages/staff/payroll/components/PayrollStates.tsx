/**
 * Shared payroll states (feature 29 Screen Requirements): loading skeleton,
 * empty, error with correlation id, denied, disabled, not found, offline.
 * Status is always carried by text, never by colour alone.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { usePayrollCopy } from '../payrollCopy';
import type { PayrollError } from '../payrollErrors';
import { formatPayrollMoney } from '../payrollMoney';
import { visuallyHidden } from './PayrollStates.helpers';

export function PayrollLoading({ rows = 4 }: { rows?: number }) {
  const t = usePayrollCopy();
  return (
    <Box role="status" aria-live="polite" aria-busy="true" sx={{ py: 2 }}>
      <Typography component="span" sx={visuallyHidden}>{t('payroll.state.loading')}</Typography>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={36} sx={{ mb: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}

export function PayrollEmpty({ message }: { message: string }) {
  return (
    <Box sx={{ py: 6, textAlign: 'center' }}>
      <Typography variant="body1" color="text.secondary">{message}</Typography>
    </Box>
  );
}

export function PayrollOffline() {
  const t = usePayrollCopy();
  return (
    <Alert severity="warning" role="alert" data-testid="payroll-offline">
      <AlertTitle>{t('payroll.state.offline')}</AlertTitle>
      {t('payroll.state.offlineDetail')}
    </Alert>
  );
}

/**
 * Maps a parsed error to its state. `onRetry` is offered only for retryable
 * states. `save` marks a failed write: no answer, a 408 or a 5xx with no known
 * code (the kinds that keep the intent, except a server-declared
 * indeterminate) may have been applied, so it reads "not confirmed", never
 * "could not be loaded" or "nothing is saved" (INV-VERIFY-191).
 */
export function PayrollErrorState({ error, onRetry, save = false }: { error: PayrollError; onRetry?: () => void; save?: boolean }) {
  const t = usePayrollCopy();
  if (save && error.outcomeUnknown && (error.kind === 'offline' || error.kind === 'unknown')) {
    return (
      <Alert severity="warning" role="alert" data-testid="payroll-unconfirmed">
        {t('payroll.error.unconfirmed')}
        {error.correlationId ? (
          <Typography variant="caption" component="p" sx={{ mt: 0.5 }} data-testid="payroll-correlation">
            {t('payroll.state.correlation')}: {error.correlationId}
          </Typography>
        ) : null}
      </Alert>
    );
  }
  if (error.kind === 'offline') return <PayrollOffline />;
  if (error.kind === 'disabled') {
    return <Alert severity="info" data-testid="payroll-disabled">{t('payroll.state.disabled')}</Alert>;
  }
  if (error.kind === 'denied') {
    return <Alert severity="info" data-testid="payroll-denied">{t('payroll.state.denied')}</Alert>;
  }
  if (error.kind === 'not_found') {
    return <Alert severity="info" data-testid="payroll-not-found">{t('payroll.state.notFound')}</Alert>;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      data-testid="payroll-error"
      action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>{t('payroll.state.retry')}</Button> : undefined}
    >
      {messageFor(error, t)}
      {error.correlationId ? (
        <Typography variant="caption" component="p" sx={{ mt: 0.5 }} data-testid="payroll-correlation">
          {t('payroll.state.correlation')}: {error.correlationId}
        </Typography>
      ) : null}
    </Alert>
  );
}

function messageFor(error: PayrollError, t: ReturnType<typeof usePayrollCopy>): string {
  switch (error.kind) {
    case 'self_approval': return t('payroll.error.selfApproval');
    case 'stale': return t('payroll.error.stale');
    case 'step_up': return t('payroll.error.stepUp');
    case 'state': return t('payroll.error.state');
    case 'rate_limited': return t('payroll.error.limit');
    case 'key_reused': return t('payroll.error.keyReused');
    case 'indeterminate': return t('payroll.error.indeterminate');
    case 'below_committed': return t('payroll.corr.belowCommitted');
    case 'parent_pending': return t('payroll.corr.parentPending');
    case 'evidence_required': return t('payroll.error.evidenceRequired');
    case 'disclosure_missing': return t('payroll.error.disclosureMissing');
    case 'provider_not_admitted': return t('payroll.error.providerNotAdmitted');
    default: return t('payroll.state.error');
  }
}

/** Amount with currency; negative amounts carry a sign and a word (UX Content). */
export function PayrollMoney({ amount, currency }: { amount: string | null | undefined; currency: string }) {
  const t = usePayrollCopy();
  const shown = formatPayrollMoney(amount, currency);
  if (!shown.negative) return <span>{shown.text}</span>;
  return (
    <span>
      {'−'}{shown.text} ({t('payroll.money.negative')})
    </span>
  );
}

export function PayrollDigest({ label, value }: { label: string; value: string | null | undefined }) {
  const t = usePayrollCopy();
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'baseline' }}>
      <Typography variant="body2" component="span" sx={{ fontWeight: 600 }}>{label}:</Typography>
      <Typography
        variant="body2"
        component="code"
        sx={{ fontFamily: 'monospace', wordBreak: 'break-all', direction: 'ltr', unicodeBidi: 'isolate' }}
      >
        {value ?? t('payroll.notAvailable')}
      </Typography>
    </Box>
  );
}

export function PayrollSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title} sx={{ mt: 3 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>{title}</Typography>
      {children}
    </Box>
  );
}
