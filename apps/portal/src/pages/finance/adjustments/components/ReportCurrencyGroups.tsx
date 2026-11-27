/**
 * One block per currency (FR-009, FR-022). Amounts of different currencies
 * are never added together, and uncertain amounts (pending, disputed,
 * indeterminate) are shown apart from settled amounts. An untracked state is
 * shown as "Not tracked yet", never as zero.
 */
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { FinanceAdjustmentsMoney, ReportCurrencyGroup } from '@/lib/api/financial/finance-adjustments/types';
import { formatLedgerMoney } from './money-format-helper';

function MoneyRows({ rows }: { rows: ReadonlyArray<readonly [string, FinanceAdjustmentsMoney | null]> }) {
  return (
    <TableBody>
      {rows.map(([label, money]) => (
        <TableRow key={label}>
          <TableCell component="th" scope="row">{label}</TableCell>
          <TableCell align="right">{money ? formatLedgerMoney(money) : 'Not tracked yet'}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

function GroupBlock({ group }: { group: ReportCurrencyGroup }) {
  const headingId = `report-group-${group.currency}`;
  return (
    <Paper component="section" aria-labelledby={headingId} variant="outlined" sx={{ p: 2 }}>
      <Typography id={headingId} variant="h6" component="h3">
        {`Currency: ${group.currency}`}
      </Typography>
      <Table size="small" aria-label={`Settled amounts in ${group.currency}`}>
        <caption>Settled (received and recorded)</caption>
        <MoneyRows
          rows={[
            ['Settled', group.settled],
            ['Approved corrections', group.approved_adjustments],
            ['Net settled', group.net_settled],
          ]}
        />
      </Table>
      <Table size="small" aria-label={`Uncertain amounts in ${group.currency}`} sx={{ mt: 2 }}>
        <caption>Not yet certain (kept apart from settled amounts)</caption>
        <MoneyRows
          rows={[
            ['Corrections waiting for approval', group.pending_adjustments],
            ['Disputed', group.disputed],
            ['Result unknown', group.indeterminate],
          ]}
        />
      </Table>
    </Paper>
  );
}

export function ReportCurrencyGroups({ groups }: { groups: ReportCurrencyGroup[] }) {
  return (
    <Box sx={{ my: 2 }}>
      <Typography variant="h6" component="h2">Totals by currency</Typography>
      <Typography sx={{ mb: 2 }}>
        Each currency is shown on its own. Amounts in different currencies are never added together.
        Unpaid amounts on invoices are not part of this report.
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        {groups.map((group) => (
          <GroupBlock key={group.currency} group={group} />
        ))}
      </Box>
    </Box>
  );
}
