/**
 * Feature 58 FR-010 / US-58.5 custody/location/holder report for one school.
 * Minimum necessary: asset id, state chip, location, custody version and a
 * holder reference (never a name or contact). Disposed and missing assets
 * stay in the cohort. Keyset-paged; missing source values are explicit.
 * Also shows the stock report as not available in this release (it needs the
 * Feature 59 movement ledger), without calling it.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { ReportQuery } from '@/lib/api/asset-journeys-aftercare';
import { fetchCustodyReport, type CustodyRow } from '@/lib/api/asset-journeys-reports';
import { classifyAftercareError } from './aftercare-errors';
import { DeniedState, ErrorWithRetry, PanelEmpty, PanelSkeleton } from './AftercareStates';
import { isDenial } from './AftercareStates.helpers';
import { REGISTER_STATE_CHIP } from './RegisterTable.helpers';

const MISSING_LABEL: Record<string, string> = {
  location: 'location',
  holder_at_as_of: 'holder at this date',
};

function holderText(row: CustodyRow): string {
  if (row.holderSource === 'UNKNOWN_AT_AS_OF') return 'Unknown at this date';
  if (!row.holderRef) return 'No holder';
  return `${row.holderRef.type === 'staff' ? 'Staff ref' : 'User ref'} ${row.holderRef.id.slice(0, 8)}`;
}

export function CustodyReportTable({ query }: { query: Omit<ReportQuery, 'cursor'> }) {
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const cursor = cursors[cursors.length - 1];
  const custody = useQuery({
    queryKey: ['asset-journeys', 'custody', query.organizationId, query.asOf, query.categoryId, cursor],
    queryFn: () => fetchCustodyReport({ ...query, cursor }),
    enabled: !!query.organizationId,
    retry: false,
  });

  let body;
  if (custody.isLoading) body = <PanelSkeleton label="Loading custody report" />;
  else if (custody.isError && isDenial(custody.error)) {
    body = <DeniedState error={classifyAftercareError(custody.error)} />;
  } else if (custody.isError) {
    body = <ErrorWithRetry error={custody.error} onRetry={() => void custody.refetch()} />;
  } else if (custody.data) {
    const report = custody.data;
    body = (
      <>
        <Alert
          severity={report.completeness.rowsWithMissingFields > 0 ? 'warning' : 'info'}
          role="status"
          aria-label="Custody completeness"
        >
          Cohort of {report.cohort.total} asset{report.cohort.total === 1 ? '' : 's'} as of{' '}
          {new Date(report.cohort.asOf).toISOString()} (disposed and missing assets included). Source version:{' '}
          {report.completeness.sourceVersion}. {report.completeness.rowsWithMissingFields} row
          {report.completeness.rowsWithMissingFields === 1 ? '' : 's'} on this page have missing source values.
        </Alert>
        {report.data.length === 0 ? (
          <PanelEmpty title="No assets in this cohort" body="No asset was acquired on or before this date." />
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Custody, location and holder report">
              <TableHead>
                <TableRow>
                  <TableCell>Asset</TableCell>
                  <TableCell>State</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Holder reference</TableCell>
                  <TableCell align="right">Custody version</TableCell>
                  <TableCell>Missing source values</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {report.data.map((r) => {
                  const chip = REGISTER_STATE_CHIP[r.state] ?? { label: r.state, color: 'default' as const };
                  return (
                    <TableRow key={r.id} data-testid={`custody-row-${r.id}`}>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{r.id.slice(0, 8)}</TableCell>
                      <TableCell>
                        <Chip size="small" label={chip.label} color={chip.color} />
                      </TableCell>
                      <TableCell>{r.location ?? 'Not recorded'}</TableCell>
                      <TableCell>{holderText(r)}</TableCell>
                      <TableCell align="right">{r.custodyVersion}</TableCell>
                      <TableCell>
                        {r.missing.length === 0 ? 'None' : r.missing.map((m) => MISSING_LABEL[m] ?? m).join(', ')}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        )}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button disabled={cursors.length <= 1} onClick={() => setCursors((c) => c.slice(0, -1))} sx={{ minHeight: 44 }}>
            Previous page
          </Button>
          <Button
            disabled={!report.meta.hasMore || !report.meta.nextCursor}
            onClick={() => setCursors((c) => [...c, report.meta.nextCursor])}
            sx={{ minHeight: 44 }}
          >
            Next page
          </Button>
        </Box>
      </>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, display: 'grid', gap: 1 }}>
      <Typography variant="h6" component="h3">
        Custody, location and holder
      </Typography>
      {body}
    </Paper>
  );
}

/** FR-010 stock report: disabled until the Feature 59 movement ledger exists. */
export function StockReportUnavailable() {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Alert severity="info" role="note" aria-label="Stock report availability">
        <AlertTitle>Stock report not available in this release</AlertTitle>
        Stock, lot, expiry, reservation and variance reporting needs the stock movement ledger, which is not part
        of this release.
      </Alert>
    </Paper>
  );
}
