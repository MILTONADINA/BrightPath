/**
 * Documents (feature 29 "Documents"; FR-003, FR-009, FR-024): issue payslips,
 * preview one payslip, generate the bank export. Export generation never
 * marks wages paid; the panel always shows the spec sentence saying so.
 * Retrieval (download) is a separate re-authorised read (FR-004): the bytes
 * go straight to a file save and are never kept in state or cached.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { usePayrollCopy } from '../payrollCopy';
import { keepsIntent, parsePayrollError, type PayrollError } from '../payrollErrors';
import {
  generatePayrollBankExport,
  getRunEmployeePayslip,
  issuePayrollPayslips,
  retrievePayrollBankExport,
} from '../payrollApi';
import { usePayrollIntent } from '../payrollHooks';
import type { PayrollBankExport, PayrollIssuedPayslip, PayrollPayslip } from '../payrollTypes';
import { PayrollDigest, PayrollErrorState } from './PayrollStates';
import { PayrollPayslipView } from './PayrollPayslipView';

export const EXPORT_IS_NOT_PAYMENT =
  'Export is not payment. Wages are marked paid only after the bank confirms each employee.';

export function PayrollDocumentsPanel({ runId, approved }: { runId: string; approved: boolean }) {
  const t = usePayrollCopy();
  const issueIntent = usePayrollIntent();
  const exportIntent = usePayrollIntent();
  const [issued, setIssued] = useState<PayrollIssuedPayslip[] | null>(null);
  const [preview, setPreview] = useState<PayrollPayslip | null>(null);
  const [bankExport, setBankExport] = useState<PayrollBankExport | null>(null);
  const [busy, setBusy] = useState<'issue' | 'export' | 'preview' | 'download' | null>(null);
  const [error, setError] = useState<PayrollError | null>(null);

  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<void>, renew?: () => void) => {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (err) {
      const parsed = parsePayrollError(err, navigator.onLine);
      if (renew && !keepsIntent(parsed)) renew();
      setError(parsed);
    } finally {
      setBusy(null);
    }
  };

  const issue = () =>
    run('issue', async () => {
      const response = await issuePayrollPayslips(runId, issueIntent.intentId);
      issueIntent.renew();
      setIssued(response.payslips);
    }, issueIntent.renew);

  const generate = () =>
    run('export', async () => {
      const response = await generatePayrollBankExport(runId, exportIntent.intentId);
      exportIntent.renew();
      setBankExport(response);
    }, exportIntent.renew);

  const download = (exportId: string) =>
    run('download', async () => {
      const file = await retrievePayrollBankExport(runId, exportId);
      saveTextFile(`payroll-bank-file-${file.exportId}.csv`, file.bytes);
    });

  const showPreview = (employeeId: string) =>
    run('preview', async () => {
      setPreview(await getRunEmployeePayslip(runId, employeeId));
    });

  return (
    <Box data-testid="payroll-documents">
      <Alert severity="warning" sx={{ mb: 2 }} data-testid="payroll-export-not-payment">
        {t('payroll.docs.exportNotPayment')}
      </Alert>
      {!approved ? (
        <Alert severity="info" sx={{ mb: 2 }}>{t('payroll.docs.needsApproval')}</Alert>
      ) : null}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Button variant="outlined" disabled={!approved || busy !== null} onClick={() => void issue()}>
          {t('payroll.docs.issuePayslips')}
        </Button>
        <Button variant="outlined" disabled={!approved || busy !== null} onClick={() => void generate()}>
          {t('payroll.docs.generateExport')}
        </Button>
      </Box>
      {error ? <Box sx={{ mb: 2 }}><PayrollErrorState error={error} /></Box> : null}
      {bankExport ? (
        <Box sx={{ mb: 2 }} data-testid="payroll-bank-export">
          <Typography variant="body2" sx={{ mb: 0.5 }}>
            {t('payroll.docs.exportReady', {
              id: bankExport.exportId,
              count: bankExport.employeeCount,
              currency: bankExport.currency,
            })}
          </Typography>
          <PayrollDigest label={t('payroll.payslip.digest')} value={bankExport.contentDigest} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1 }}>
            <Button size="small" variant="outlined" disabled={busy !== null}
              onClick={() => void download(bankExport.exportId)}>
              {t('payroll.docs.download')}
            </Button>
            <Typography variant="body2" color="text.secondary">{t('payroll.docs.downloadNote')}</Typography>
          </Box>
        </Box>
      ) : null}
      {issued && issued.length > 0 ? (
        <List dense aria-label={t('payroll.docs.issuePayslips')}>
          {issued.map((slip) => (
            <ListItem
              key={slip.payslipId}
              secondaryAction={
                <Button size="small" disabled={busy !== null} onClick={() => void showPreview(slip.employeeId)}>
                  {t('payroll.docs.preview')}
                </Button>
              }
            >
              <Typography variant="body2">{slip.employeeId}</Typography>
            </ListItem>
          ))}
        </List>
      ) : null}
      {preview ? <Box sx={{ mt: 2 }}><PayrollPayslipView payslip={preview} /></Box> : null}
    </Box>
  );
}

/** Hands the bytes to the browser's save dialog; nothing is stored. */
function saveTextFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.rel = 'noopener';
    link.click();
  } finally {
    // Revoke after the click has been handled so the save is not cancelled.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
