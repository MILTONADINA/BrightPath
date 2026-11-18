/**
 * Payslip view (FR-023, FR-024). Minimum-data projection: lines, exact
 * currency, run version and the content hash. It never states that wages were
 * sent or settled by a bank; the notice says the opposite explicitly.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { usePayrollCopy, type PayrollCopyKey } from '../payrollCopy';
import type { PayrollPayslip } from '../payrollTypes';
import { PayrollDigest, PayrollMoney } from './PayrollStates';

export function PayrollPayslipView({ payslip }: { payslip: PayrollPayslip }) {
  const t = usePayrollCopy();
  const na = t('payroll.notAvailable');
  return (
    <Box component="article" aria-labelledby="payroll-payslip-title" data-testid="payroll-payslip">
      <Typography id="payroll-payslip-title" variant="h6" component="h2" sx={{ mb: 1 }}>
        {t('payroll.payslip.title')} · {payslip.employeeId}
      </Typography>
      <Alert severity="info" sx={{ mb: 1.5 }} data-testid="payroll-payslip-notice">
        {t('payroll.payslip.notice')}
      </Alert>
      <Box sx={{ display: 'grid', gap: 0.5, mb: 1.5 }}>
        <PayrollDigest label={t('payroll.payslip.version')} value={String(payslip.runVersion)} />
        <PayrollDigest label={t('payroll.hash.calculation')} value={payslip.calculationDigest} />
        <PayrollDigest label={t('payroll.payslip.digest')} value={payslip.contentDigest} />
      </Box>
      <Table size="small" aria-label={t('payroll.payslip.title')}>
        <TableHead>
          <TableRow>
            <TableCell scope="col">{t('payroll.review.col.kind')}</TableCell>
            <TableCell scope="col" align="right">{t('payroll.review.col.amount')}</TableCell>
            <TableCell scope="col">{t('payroll.review.col.rule')}</TableCell>
            <TableCell scope="col">{t('payroll.review.col.source')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {payslip.lines.map((line, index) => (
            <TableRow key={`${line.kind}:${line.sourceRef}:${index}`}>
              <TableCell>{t(`payroll.kind.${line.kind}` as PayrollCopyKey)}</TableCell>
              <TableCell align="right"><PayrollMoney amount={line.amount} currency={payslip.currency} /></TableCell>
              <TableCell sx={{ fontFamily: 'monospace' }}>{line.ruleId ?? na}</TableCell>
              <TableCell sx={{ fontFamily: 'monospace' }}>{line.sourceRef}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
