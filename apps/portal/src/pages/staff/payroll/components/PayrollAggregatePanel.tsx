/**
 * Payroll aggregate privacy panel (FR-028, BP-PAYROLL-PRIVACY-AC-001). Asks
 * only for purpose "payroll". A small cohort is suppressed by the backend and
 * shown here as "Suppressed" with no figure at all; a cell whose value is not
 * an exact decimal is also shown as suppressed, never as a number. Totals are
 * per currency and never added across currencies. Each state is text plus an
 * icon, never colour alone, and a screen-reader summary states the totals.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { usePayrollCopy } from '../payrollCopy';
import { parsePayrollError } from '../payrollErrors';
import { formatPayrollMoney } from '../payrollMoney';
import { usePayrollAggregates } from '../payrollReconcileHooks';
import {
  PayrollEmpty,
  PayrollErrorState,
  PayrollLoading,
  PayrollMoney,
  PayrollOffline,
  PayrollSection,
  visuallyHidden,
} from './PayrollStates';

function SuppressedLabel() {
  const t = usePayrollCopy();
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }} data-testid="payroll-agg-suppressed">
      <VisibilityOffOutlined fontSize="small" aria-hidden="true" />
      <span>{t('payroll.agg.suppressed')}</span>
    </Box>
  );
}

/** Rows sorted by currency; a malformed cell becomes null (rendered suppressed). */
export function aggregateRows(totals: Record<string, string>): Array<{ currency: string; amount: string | null }> {
  return Object.keys(totals)
    .sort((a, b) => a.localeCompare(b))
    .map((currency) => {
      const shown = formatPayrollMoney(totals[currency], currency);
      return { currency, amount: shown.valid ? totals[currency] : null };
    });
}

function AggregateContent({ runId }: { runId: string }) {
  const t = usePayrollCopy();
  const online = useOnlineStatus();
  const query = usePayrollAggregates(runId);

  if (!online) return <PayrollOffline />;
  if (query.isLoading) return <PayrollLoading rows={2} />;
  if (query.isError) {
    return <PayrollErrorState error={parsePayrollError(query.error, navigator.onLine)} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  if (!data) return null;

  if (data.status !== 'OK') {
    return (
      <Alert severity="info" icon={<VisibilityOffOutlined />} data-testid="payroll-agg-cohort-suppressed">
        <Typography component="span" sx={visuallyHidden}>{t('payroll.agg.srSuppressed')}</Typography>
        <span aria-hidden="true">
          <strong>{t('payroll.agg.suppressed')}.</strong> {t('payroll.agg.suppressedDetail')}
        </span>
      </Alert>
    );
  }

  const rows = aggregateRows(data.totals);
  if (rows.length === 0) return <PayrollEmpty message={t('payroll.agg.empty')} />;
  const spoken = rows
    .map((row) => {
      if (row.amount === null) return `${row.currency} ${t('payroll.agg.suppressed')}`;
      const shown = formatPayrollMoney(row.amount, row.currency);
      return shown.negative ? `${shown.text} (${t('payroll.money.negative')})` : shown.text;
    })
    .join('; ');

  return (
    <Box data-testid="payroll-agg-table">
      <Typography component="p" sx={visuallyHidden} data-testid="payroll-agg-sr-summary">
        {t('payroll.agg.srSummary', { count: data.employeeCount, totals: spoken })}
      </Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>{t('payroll.agg.employees', { count: data.employeeCount })}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('payroll.agg.perCurrency')}</Typography>
      <Table size="small" aria-label={t('payroll.agg.title')}>
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">{t('payroll.agg.col.currency')}</TableCell>
            <TableCell component="th" scope="col" align="right">{t('payroll.agg.col.total')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.currency} data-testid={`payroll-agg-row-${row.currency}`}>
              <TableCell component="th" scope="row">{row.currency}</TableCell>
              <TableCell align="right">
                {row.amount === null ? <SuppressedLabel /> : <PayrollMoney amount={row.amount} currency={row.currency} />}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

export function PayrollAggregatePanel({ runId }: { runId: string }) {
  const t = usePayrollCopy();
  return (
    <PayrollSection title={t('payroll.agg.title')}>
      <AggregateContent runId={runId} />
    </PayrollSection>
  );
}
