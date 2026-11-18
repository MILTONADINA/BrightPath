/**
 * US-58.5 per-currency valuation. Each currency has its own subtotal; there is
 * deliberately no cross-currency total. POLICY_MISSING is shown explicitly.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { ValuationReport } from '@/lib/api/asset-journeys-aftercare';
import { PanelEmpty } from './AftercareStates';

const BASIS_LABEL: Record<string, string> = {
  RECORDED_PURCHASE_COST: 'Recorded purchase cost',
};

export function ValuationPartitions({ report }: { report: ValuationReport }) {
  const policyMissing = report.valuationStatus === 'POLICY_MISSING';
  return (
    <Box component="section" aria-labelledby="asj-valuation-title" sx={{ display: 'grid', gap: 1 }}>
      <Typography id="asj-valuation-title" variant="h6" component="h3">
        Valuation by currency
      </Typography>
      {policyMissing ? (
        <Alert severity="warning" role="status">
          <AlertTitle>POLICY_MISSING</AlertTitle>
          No accounting valuation policy is available, so carrying value is not calculated. Only the
          recorded cost is shown, per currency.
        </Alert>
      ) : null}
      {report.completeness.currencyMissingCount > 0 ? (
        <Alert severity="warning" role="status">
          {report.completeness.currencyMissingCount} asset
          {report.completeness.currencyMissingCount === 1 ? '' : 's'} have no recorded currency and are
          not included in any currency subtotal.
        </Alert>
      ) : null}
      {report.partitions.length === 0 ? (
        <PanelEmpty title="No valued assets" body="No asset in this cohort has a recorded cost and currency." />
      ) : (
        <Table size="small" aria-label="Per-currency subtotals">
          <caption>
            Basis: {BASIS_LABEL[report.basis] ?? report.basis}. Currencies are never added together.
          </caption>
          <TableHead>
            <TableRow>
              <TableCell>Currency</TableCell>
              <TableCell align="right">Assets</TableCell>
              <TableCell align="right">Recorded cost subtotal</TableCell>
              <TableCell>Carrying value</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {report.partitions.map((p) => (
              <TableRow key={p.currency} data-testid={`valuation-${p.currency}`}>
                <TableCell>{p.currency}</TableCell>
                <TableCell align="right">{p.assetCount}</TableCell>
                {/* Exact decimal string from the server; never re-computed here. */}
                <TableCell align="right">
                  {p.recordedCost} {p.currency}
                </TableCell>
                <TableCell>{policyMissing ? 'POLICY_MISSING' : report.valuationStatus}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
}
