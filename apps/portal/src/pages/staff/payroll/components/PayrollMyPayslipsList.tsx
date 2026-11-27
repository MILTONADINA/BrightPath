/**
 * "My payslips" list (feature 29 "Employee view"; FR-023). GET
 * /payroll/payslips returns only the caller's own approved payslips, newest
 * first, keyset paged. Read-only: rows link to the payslip view.
 */
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { usePayrollCopy } from '../payrollCopy';
import { parsePayrollError } from '../payrollErrors';
import { useOwnPayslips } from '../payrollHooks';
import { PayrollEmpty, PayrollErrorState, PayrollLoading } from './PayrollStates';
import { visuallyHidden } from './PayrollStates.helpers';

export const MY_PAYSLIPS_PATH = '/staff/payroll/my-payslips';

export function PayrollMyPayslipsList() {
  const t = usePayrollCopy();
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const query = useOwnPayslips(cursors[cursors.length - 1]);

  if (query.isLoading) return <PayrollLoading rows={4} />;
  if (query.isError) {
    return <PayrollErrorState error={parsePayrollError(query.error, navigator.onLine)} onRetry={() => void query.refetch()} />;
  }
  const items = query.data?.items ?? [];
  return (
    <Box data-testid="payroll-my-payslips">
      {items.length === 0 ? (
        <PayrollEmpty message={t('payroll.my.empty')} />
      ) : (
        <Table size="small" aria-label={t('payroll.my.title')}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">{t('payroll.my.col.issued')}</TableCell>
              <TableCell scope="col">{t('payroll.my.col.version')}</TableCell>
              <TableCell scope="col">{t('payroll.my.col.currency')}</TableCell>
              <TableCell scope="col"><Box component="span" sx={visuallyHidden}>{t('payroll.my.open')}</Box></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((slip) => (
              <TableRow key={slip.payslipId}>
                <TableCell>{slip.issuedAt}</TableCell>
                <TableCell>{slip.runVersion}</TableCell>
                <TableCell>{slip.currency}</TableCell>
                <TableCell>
                  <Link component={RouterLink} to={`${MY_PAYSLIPS_PATH}/${encodeURIComponent(slip.payslipId)}`}>
                    {t('payroll.my.open')}
                    <Box component="span" sx={visuallyHidden}> {slip.issuedAt}</Box>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Box component="nav" aria-label={t('payroll.my.title')} sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
        <Button variant="outlined" disabled={cursors.length <= 1} onClick={() => setCursors((c) => c.slice(0, -1))}>
          {t('payroll.runs.previous')}
        </Button>
        <Button
          variant="outlined"
          disabled={!query.data?.nextCursor}
          onClick={() => {
            const next = query.data?.nextCursor;
            if (next) setCursors((c) => [...c, next]);
          }}
        >
          {t('payroll.runs.next')}
        </Button>
      </Box>
    </Box>
  );
}
