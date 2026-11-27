/**
 * Calculation review (feature 29 "Run workspace"; FR-010): every line with its
 * currency, rule and source provenance, plus the rule set, rounding policy and
 * content hash the result binds. Display only.
 */
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { usePayrollCopy, type PayrollCopyKey } from '../payrollCopy';
import type { PayrollCalculationResult } from '../payrollTypes';
import { PayrollDigest, PayrollMoney } from './PayrollStates';

export function PayrollCalculationReview({ result }: { result: PayrollCalculationResult | null | undefined }) {
  const t = usePayrollCopy();
  if (!result) {
    return <Typography color="text.secondary">{t('payroll.review.none')}</Typography>;
  }
  const na = t('payroll.notAvailable');
  return (
    <Box data-testid="payroll-calculation-review">
      <Box sx={{ display: 'grid', gap: 0.5, mb: 2 }}>
        <PayrollDigest label={t('payroll.hash.calculation')} value={result.contentDigest} />
        <PayrollDigest label={t('payroll.hash.cohort')} value={result.cohortDigest} />
        <PayrollDigest label={t('payroll.review.ruleSet')} value={result.ruleSetId} />
        <PayrollDigest label={t('payroll.review.provenance')} value={result.provenanceRef} />
        <PayrollDigest
          label={t('payroll.review.rounding')}
          value={`${result.policy.roundingMode}, ${result.policy.minorUnits}`}
        />
        <PayrollDigest
          label={t('payroll.review.effective')}
          value={result.policy.effectiveTo ? `${result.policy.effectiveFrom} – ${result.policy.effectiveTo}` : result.policy.effectiveFrom}
        />
      </Box>
      <TableContainer sx={{ maxBlockSize: 480 }}>
        <Table size="small" stickyHeader aria-label={t('payroll.review.title')}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">{t('payroll.review.col.employee')}</TableCell>
              <TableCell scope="col">{t('payroll.review.col.kind')}</TableCell>
              <TableCell scope="col" align="right">{t('payroll.review.col.amount')}</TableCell>
              <TableCell scope="col">{t('payroll.review.col.rule')}</TableCell>
              <TableCell scope="col">{t('payroll.review.col.source')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {result.lines.map((line, index) => (
              <TableRow key={`${line.employeeId}:${line.kind}:${line.sourceRef}:${index}`}>
                <TableCell>{line.employeeId}</TableCell>
                <TableCell>{t(`payroll.kind.${line.kind}` as PayrollCopyKey)}</TableCell>
                <TableCell align="right"><PayrollMoney amount={line.amount} currency={line.currency} /></TableCell>
                <TableCell sx={{ fontFamily: 'monospace' }}>{line.ruleId ?? na}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace' }}>{line.sourceRef}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
