/**
 * Report summary, completeness banner and the rows of the current page
 * (FR-012, FR-022). A partial view is always announced: totals cover the
 * whole as-of cohort, and the row list says which part of it is shown.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import HistoryIcon from '@mui/icons-material/History';
import type { LedgerReport } from '@/lib/api/financial/finance-adjustments/types';
import { ValueList } from './AdjustmentsStatus';
import { formatLedgerMoney } from './money-format-helper';

export function ReportSummary({ report, pageNumber }: { report: LedgerReport; pageNumber: number }) {
  const complete = report.completeness === 'COMPLETE';
  const morePages = report.next_cursor !== null || pageNumber > 1;
  return (
    <>
      <ValueList
        items={[
          ['As of', report.as_of],
          ['Settlements in this report', String(report.settlement_count)],
          ['Source version', report.source_version],
          ['Cohort fingerprint', report.cohort_digest],
          ['Not tracked yet', report.untracked_states.length ? report.untracked_states.join(', ') : 'None'],
        ]}
      />
      {complete ? (
        <Alert severity="info" sx={{ my: 2 }}>
          <AlertTitle>Totals are complete</AlertTitle>
          {`The totals include all ${report.settlement_count} settlements as of ${report.as_of}.`}
          {morePages
            ? ` The list below is page ${pageNumber}; it shows ${report.rows.length} of them. The totals do not change between pages.`
            : ''}
        </Alert>
      ) : (
        <Alert severity="warning" sx={{ my: 2 }}>
          <AlertTitle>{`This report is not complete (${report.completeness})`}</AlertTitle>
          Totals may be missing rows. Do not use them as final figures.
        </Alert>
      )}
    </>
  );
}

export function StaleNotice({ reason }: { reason: 'refresh_failed' | 'as_of_changed' }) {
  return (
    <Alert severity="warning" icon={<HistoryIcon />} role="status" sx={{ my: 2 }}>
      <AlertTitle>This report may be out of date</AlertTitle>
      {reason === 'refresh_failed'
        ? 'It could not be refreshed. You are seeing the earlier report.'
        : 'The as-of time you entered has not been applied yet. Select Show report to apply it.'}
    </Alert>
  );
}

export function ReportRowsTable({ report }: { report: LedgerReport }) {
  if (report.rows.length === 0) return null;
  return (
    <>
      <Typography variant="h6" component="h2" sx={{ mt: 3 }}>Settlements</Typography>
      <Table size="small" aria-label="Settlements in this report">
        <caption>{`Showing ${report.rows.length} of ${report.settlement_count} settlements as of ${report.as_of}`}</caption>
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">Reference</TableCell>
            <TableCell component="th" scope="col">Method</TableCell>
            <TableCell component="th" scope="col">Payer</TableCell>
            <TableCell component="th" scope="col">Date received</TableCell>
            <TableCell component="th" scope="col" align="right">Amount</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {report.rows.map((row) => (
            <TableRow key={row.settlement_id}>
              <TableCell>{row.reference}</TableCell>
              <TableCell>{row.kind}</TableCell>
              <TableCell>{row.payer_text ?? row.payer_ref}</TableCell>
              <TableCell>{row.captured_on}</TableCell>
              <TableCell align="right">{formatLedgerMoney(row.money)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
