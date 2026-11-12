/**
 * Payment status board (US-29.5; FR-021, FR-022, FR-030). Per employee, each
 * payment fact is a distinct state with a text label and an icon (never
 * colour alone). Accepted is never shown as settled. Server totals are shown
 * per currency exactly as sent; the "still being checked" total is computed
 * per currency with exact BigInt arithmetic and is never summed across
 * currencies. Read-only: acceptance, settlement and returns come only from
 * authenticated provider evidence, never from this screen.
 */
import type { ReactElement } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import HelpOutline from '@mui/icons-material/HelpOutline';
import HourglassEmpty from '@mui/icons-material/HourglassEmpty';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import ThumbUpOutlined from '@mui/icons-material/ThumbUpOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import { usePayrollCopy, type PayrollCopyKey } from '../payrollCopy';
import { formatPayrollMoney, totalByCurrency } from '../payrollMoney';
import type { PayrollPaymentSummary } from '../payrollTypes';
import { PayrollEmpty, PayrollMoney, visuallyHidden } from './PayrollStates';

type ChipColor = 'default' | 'info' | 'success' | 'warning' | 'error';

const STATE_VIEW: Record<string, { icon: ReactElement; color: ChipColor }> = {
  INSTRUCTED: { icon: <SendOutlined fontSize="small" />, color: 'default' },
  ACCEPTED: { icon: <ThumbUpOutlined fontSize="small" />, color: 'info' },
  SETTLED: { icon: <CheckCircleOutlined fontSize="small" />, color: 'success' },
  RETURNED: { icon: <UndoOutlined fontSize="small" />, color: 'warning' },
  INDETERMINATE: { icon: <HourglassEmpty fontSize="small" />, color: 'warning' },
  UNRESOLVED: { icon: <ReportProblemOutlined fontSize="small" />, color: 'error' },
};

const UNKNOWN_VIEW = { icon: <HelpOutline fontSize="small" />, color: 'default' as ChipColor };

export function paymentStateLabelKey(state: string): PayrollCopyKey {
  return state in STATE_VIEW ? (`payroll.state.${state}` as PayrollCopyKey) : 'payroll.state.unknown';
}

export function PayrollPaymentStateChip({ state }: { state: string }) {
  const t = usePayrollCopy();
  const view = STATE_VIEW[state] ?? UNKNOWN_VIEW;
  return (
    <Chip
      size="small"
      variant="outlined"
      color={view.color}
      icon={view.icon}
      label={t(paymentStateLabelKey(state))}
      data-state={state in STATE_VIEW ? state : 'UNKNOWN'}
    />
  );
}

export function PayrollPaymentBoard({ summary }: { summary: PayrollPaymentSummary }) {
  const t = usePayrollCopy();
  const checking = totalByCurrency(summary.instructions.filter((i) => i.state === 'INDETERMINATE'));
  const anyIndeterminate = checking.length > 0;
  const anyAccepted = summary.instructions.some((i) => i.state === 'ACCEPTED');

  return (
    <Box data-testid="payroll-payment-board">
      {anyIndeterminate ? (
        <Alert severity="warning" role="alert" sx={{ mb: 2 }} data-testid="payroll-indeterminate-warning">
          {t('payroll.board.indeterminate')}
        </Alert>
      ) : null}
      {anyAccepted ? (
        <Alert severity="info" sx={{ mb: 2 }} data-testid="payroll-accepted-not-settled">
          {t('payroll.board.acceptedNotSettled')}
        </Alert>
      ) : null}
      <Typography variant="subtitle1" component="h3" sx={{ mb: 1 }}>{t('payroll.board.totalsTitle')}</Typography>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, m: 0, mb: 2 }}>
        {summary.currencies.map((c) => (
          <Box key={c.currency} sx={{ display: 'contents' }} data-testid={`payroll-totals-${c.currency}`}>
            <Box component="span" sx={visuallyHidden}>
              {t('payroll.board.srTotals', {
                currency: c.currency,
                instructed: formatPayrollMoney(c.instructed, c.currency).text,
                accepted: formatPayrollMoney(c.accepted, c.currency).text,
                settled: formatPayrollMoney(c.settled, c.currency).text,
              })}
            </Box>
            <Box component="dt" aria-hidden="true" sx={{ fontWeight: 600 }}>{t('payroll.board.instructed')}</Box>
            <Box component="dd" aria-hidden="true" sx={{ m: 0 }}><PayrollMoney amount={c.instructed} currency={c.currency} /></Box>
            <Box component="dt" aria-hidden="true" sx={{ fontWeight: 600 }}>{t('payroll.board.accepted')}</Box>
            <Box component="dd" aria-hidden="true" sx={{ m: 0 }}><PayrollMoney amount={c.accepted} currency={c.currency} /></Box>
            <Box component="dt" aria-hidden="true" sx={{ fontWeight: 600 }}>{t('payroll.board.settled')}</Box>
            <Box component="dd" aria-hidden="true" sx={{ m: 0 }}><PayrollMoney amount={c.settled} currency={c.currency} /></Box>
          </Box>
        ))}
        {summary.unresolved.map((u) => (
          <Box key={`unresolved-${u.currency}`} sx={{ display: 'contents' }} data-testid={`payroll-unresolved-${u.currency}`}>
            <Box component="dt" sx={{ fontWeight: 600 }}>{t('payroll.board.unresolved')}</Box>
            <Box component="dd" sx={{ m: 0 }}><PayrollMoney amount={u.amount} currency={u.currency} /></Box>
          </Box>
        ))}
        {checking.map((c) => (
          <Box key={`checking-${c.currency}`} sx={{ display: 'contents' }} data-testid={`payroll-checking-${c.currency}`}>
            <Box component="dt" sx={{ fontWeight: 600 }}>{t('payroll.board.checking')}</Box>
            <Box component="dd" sx={{ m: 0 }}>
              {c.amount === null ? t('payroll.notAvailable') : <PayrollMoney amount={c.amount} currency={c.currency} />}
            </Box>
          </Box>
        ))}
      </Box>
      {summary.instructions.length === 0 ? (
        <PayrollEmpty message={t('payroll.board.empty')} />
      ) : (
        <Table size="small" aria-label={t('payroll.board.title')}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">{t('payroll.board.col.employee')}</TableCell>
              <TableCell scope="col" align="right">{t('payroll.board.col.amount')}</TableCell>
              <TableCell scope="col">{t('payroll.board.col.state')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {summary.instructions.map((row, index) => (
              <TableRow key={`${row.employeeId}:${row.currency}:${index}`} data-testid="payroll-board-row">
                <TableCell>{row.employeeId}</TableCell>
                <TableCell align="right"><PayrollMoney amount={row.amount} currency={row.currency} /></TableCell>
                <TableCell>
                  <PayrollPaymentStateChip state={row.state} />
                  {row.state === 'INDETERMINATE' ? (
                    <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
                      {t('payroll.board.indeterminate')}
                    </Typography>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
}
