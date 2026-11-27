import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  collectionIntentStatusLabel,
  fetchCollectionIntents,
  formatExactAmount,
} from '@/lib/api/saas-lifecycle';
import { LifecycleStatusChip } from '@/pages/billing/saas-standing/LifecycleStatusChip';
import { ZonedTime } from '@/pages/billing/saas-standing/ZonedTime';
import { ListError, ListSkeleton, PageControls } from './ListStates';
import { useKeysetPages } from './useKeysetPages';

/**
 * Operator console: collection intents with the indeterminate flag. Each
 * amount is shown with its own currency; rows are never totalled, because a
 * page may mix currencies (INV-MONEY-002).
 */
export function CollectionIntentsTable() {
  const pages = useKeysetPages(['saas-lifecycle', 'collection-intents'], fetchCollectionIntents);
  const { query } = pages;

  if (query.isPending) return <ListSkeleton label="Loading collection intents" />;
  if (query.isError) {
    return <ListError error={query.error} onRetry={() => void query.refetch()} testId="saas-intents" />;
  }
  const rows = query.data.data;
  if (rows.length === 0) {
    return (
      <Typography color="text.secondary" data-testid="saas-intents-empty">
        No collection intents to show.
      </Typography>
    );
  }

  return (
    <>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label="Collection intents">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Tenant</TableCell>
              <TableCell scope="col">Term</TableCell>
              <TableCell scope="col">Amount</TableCell>
              <TableCell scope="col">Method</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">Indeterminate</TableCell>
              <TableCell scope="col">Next check</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const status = collectionIntentStatusLabel(row.status);
              const indeterminate = row.indeterminate || row.status === 'indeterminate';
              return (
                <TableRow key={row.id} data-indeterminate={indeterminate ? 'true' : 'false'}>
                  <TableCell scope="row">{row.tenant_name ?? row.tenant_id}</TableCell>
                  <TableCell>{row.term_no ?? 'Unknown'}</TableCell>
                  <TableCell>{formatExactAmount(row.amount, row.currency) ?? 'Amount unavailable'}</TableCell>
                  <TableCell>{row.method === 'provider' ? 'Provider' : 'Manual'}</TableCell>
                  <TableCell>
                    <LifecycleStatusChip label={status.label} tone={status.tone} />
                  </TableCell>
                  <TableCell>
                    {indeterminate ? (
                      <LifecycleStatusChip label="Yes - being confirmed" tone="warning" context="Indeterminate" />
                    ) : (
                      'No'
                    )}
                  </TableCell>
                  <TableCell>
                    <ZonedTime iso={row.next_check_at} timeZone="UTC" fallback="None" />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <PageControls
        label="Collection intents"
        pageNumber={pages.pageNumber}
        hasNext={pages.hasNext}
        hasPrevious={pages.hasPrevious}
        onNext={pages.next}
        onPrevious={pages.previous}
      />
    </>
  );
}
