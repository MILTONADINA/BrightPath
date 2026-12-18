/**
 * US-29.3 / FR-001, FR-002: independent approval dialog. Shows the cohort and
 * calculation hashes being approved, states that a different principal from
 * the preparer must approve, and sends those exact hashes with one intent id
 * (Idempotency-Key header + body intent key). Focus moves to the title on open
 * and MUI returns it to the trigger on close. The server is authoritative:
 * self-approval, stale hashes and missing step-up are discriminated by code.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import { usePayrollCopy } from '../payrollCopy';
import { keepsIntent, parsePayrollError, type PayrollError } from '../payrollErrors';
import { approvePayrollRun } from '../payrollApi';
import { usePayrollIntent } from '../payrollHooks';
import type { PayrollApprovalResponse } from '../payrollTypes';
import { PayrollDigest, PayrollErrorState } from './PayrollStates';

export interface PayrollApprovalDialogProps {
  open: boolean;
  onClose: () => void;
  runId: string;
  cohortDigest: string;
  calculationDigest: string;
  preparerId?: string | null;
  currentPrincipalId?: string | null;
  onApproved: (response: PayrollApprovalResponse) => void;
}

export function PayrollApprovalDialog(props: PayrollApprovalDialogProps) {
  const { open, onClose, runId, cohortDigest, calculationDigest, preparerId, currentPrincipalId, onApproved } = props;
  const t = usePayrollCopy();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { intentId, renew } = usePayrollIntent();
  const [reviewed, setReviewed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<PayrollError | null>(null);
  const ownRun = Boolean(preparerId && currentPrincipalId && preparerId === currentPrincipalId);

  // A different cohort/calculation is a different user intent.
  useEffect(() => {
    renew();
    setReviewed(false);
    setError(null);
  }, [cohortDigest, calculationDigest, renew]);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      const response = await approvePayrollRun({ runId, intentId, cohortDigest, calculationDigest });
      renew();
      setReviewed(false);
      onApproved(response);
    } catch (err) {
      // A lost/unknown outcome keeps the intent so a retry cannot approve twice;
      // a coded refusal (stale, step-up, ...) makes the next attempt a new intent.
      const parsed = parsePayrollError(err, navigator.onLine);
      if (!keepsIntent(parsed)) renew();
      setError(parsed);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      aria-labelledby="payroll-approve-title"
      aria-describedby="payroll-approve-separation"
      maxWidth="sm"
      fullWidth
      slotProps={{ transition: { onEntered: () => titleRef.current?.focus() } }}
    >
      <DialogTitle id="payroll-approve-title" ref={titleRef} tabIndex={-1} sx={{ outline: 'none' }}>
        {t('payroll.approve.title')}
      </DialogTitle>
      <DialogContent>
        <Typography id="payroll-approve-separation" sx={{ mb: 1.5, fontWeight: 600 }}>
          {t('payroll.approve.separation')}
        </Typography>
        <Box sx={{ display: 'grid', gap: 0.75, mb: 1.5 }} data-testid="payroll-approve-hashes">
          <PayrollDigest label={t('payroll.hash.cohort')} value={cohortDigest} />
          <PayrollDigest label={t('payroll.hash.calculation')} value={calculationDigest} />
        </Box>
        <Typography variant="body2" sx={{ mb: 1.5 }}>{t('payroll.approve.binding')}</Typography>
        {ownRun ? (
          <Alert severity="warning" sx={{ mb: 1.5 }} data-testid="payroll-approve-own-run">
            {t('payroll.approve.ownRun')}
          </Alert>
        ) : null}
        <FormControlLabel
          control={
            <Checkbox checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} disabled={ownRun || pending} />
          }
          label={t('payroll.approve.confirmCheck')}
        />
        {error ? <Box sx={{ mt: 1.5 }}><PayrollErrorState error={error} save /></Box> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>{t('payroll.approve.cancel')}</Button>
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={!reviewed || ownRun || pending || error?.kind === 'self_approval'}
        >
          {t('payroll.approve.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
