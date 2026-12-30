/**
 * Payroll runs table (feature 29 "Payroll runs"): period, status, cohort size
 * and net totals per currency. Totals are never summed across currencies; a
 * missing field shows "Not available", never zero. Keyboard-complete: every
 * row action is a native link/button.
 */
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { usePayrollCopy } from '../payrollCopy';
import type { PayrollRunSummary } from '../payrollTypes';
import { formatPayrollMoney } from '../payrollMoney';
import { PayrollMoney } from './PayrollStates';
import { visuallyHidden } from './PayrollStates.helpers';

export const PAYROLL_BASE_PATH = '/staff/payroll';

function payrollRunPath(runId: string): string {
  return `${PAYROLL_BASE_PATH}/runs/${encodeURIComponent(runId)}`;
}

function periodText(run: PayrollRunSummary, fallback: string): string {
  if (!run.periodStart || !run.periodEnd) return fallback;
  return `${run.periodStart} – ${run.periodEnd}`;
}

export function PayrollRunsTable({ runs }: { runs: PayrollRunSummary[] }) {
  const t = usePayrollCopy();
  const na = t('payroll.notAvailable');
  return (
    <TableContainer>
      <Table size="small" aria-label={t('payroll.runs.title')}>
        <TableHead>
          <TableRow>
            <TableCell scope="col">{t('payroll.runs.col.period')}</TableCell>
            <TableCell scope="col">{t('payroll.runs.col.status')}</TableCell>
            <TableCell scope="col" align="right">{t('payroll.runs.col.cohort')}</TableCell>
            <TableCell scope="col">{t('payroll.runs.col.totals')}</TableCell>
            <TableCell scope="col"><Box component="span" sx={visuallyHidden}>{t('payroll.runs.col.open')}</Box></TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {runs.map((run) => {
            const totals = Array.isArray(run.totals) ? run.totals : null;
            const srTotals = totals
              ? totals.map((x) => formatPayrollMoney(x.net, x.currency).text).join('; ')
              : na;
            return (
              <TableRow key={`${run.runId}:${run.version}`} hover>
                <TableCell>{periodText(run, na)}</TableCell>
                <TableCell>
                  <Chip size="small" variant="outlined" label={run.status} />
                </TableCell>
                <TableCell align="right">{run.memberCount}</TableCell>
                <TableCell aria-label={srTotals}>
                  {totals && totals.length > 0 ? (
                    <Box component="ul" sx={{ m: 0, paddingInlineStart: 0, listStyle: 'none' }}>
                      {totals.map((x) => (
                        <li key={x.currency}><PayrollMoney amount={x.net} currency={x.currency} /></li>
                      ))}
                    </Box>
                  ) : (
                    na
                  )}
                </TableCell>
                <TableCell>
                  <Link component={RouterLink} to={payrollRunPath(run.runId)}>
                    {t('payroll.runs.open')}
                    <Box component="span" sx={visuallyHidden}> {periodText(run, run.runId)}</Box>
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
