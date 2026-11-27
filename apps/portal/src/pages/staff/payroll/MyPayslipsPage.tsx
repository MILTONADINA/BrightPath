/**
 * Employee "My payslips" (feature 29 "Employee view"; FR-023, FR-024).
 * Read-only. The backend authorizes by relationship (own employee record),
 * never by rank, and answers a non-disclosing 404 otherwise. Without an id
 * the page lists the caller's own payslips; with an id it shows one.
 */
import { Link as RouterLink, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { usePayrollCopy } from './payrollCopy';
import { parsePayrollError } from './payrollErrors';
import { useOwnPayslip } from './payrollHooks';
import { PayrollGate } from './components/PayrollGate';
import { MY_PAYSLIPS_PATH, PayrollMyPayslipsList } from './components/PayrollMyPayslipsList';
import { PayrollPayslipView } from './components/PayrollPayslipView';
import { PayrollErrorState, PayrollLoading } from './components/PayrollStates';

function OwnPayslip({ payslipId }: { payslipId: string }) {
  const t = usePayrollCopy();
  const query = useOwnPayslip(payslipId);
  return (
    <Box>
      <Link component={RouterLink} to={MY_PAYSLIPS_PATH} sx={{ display: 'inline-block', mb: 2 }}>
        {t('payroll.my.back')}
      </Link>
      {query.isLoading ? <PayrollLoading rows={5} /> : null}
      {query.isError ? (
        <PayrollErrorState error={parsePayrollError(query.error, navigator.onLine)} onRetry={() => void query.refetch()} />
      ) : null}
      {query.data ? <PayrollPayslipView payslip={query.data} /> : null}
    </Box>
  );
}

export function MyPayslipsPage() {
  const t = usePayrollCopy();
  const { payslipId } = useParams<{ payslipId?: string }>();
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>{t('payroll.my.title')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('payroll.my.readOnly')}</Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <PayrollGate>
          {payslipId ? <OwnPayslip payslipId={payslipId} /> : <PayrollMyPayslipsList />}
        </PayrollGate>
      </Paper>
    </Box>
  );
}

export default MyPayslipsPage;
