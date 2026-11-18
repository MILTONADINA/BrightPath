import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  REACTIVATABLE_STATUSES,
  SAAS_OPERATION,
  fetchRenewalsDue,
  isOperationAdmitted,
  subscriptionStatusLabel,
  type RenewalDueRow,
} from '@/lib/api/saas-lifecycle';
import { LifecycleStatusChip } from '@/pages/billing/saas-standing/LifecycleStatusChip';
import { ZonedTime } from '@/pages/billing/saas-standing/ZonedTime';
import { ListError, ListSkeleton, PageControls } from './ListStates';
import { useKeysetPages } from './useKeysetPages';

interface RenewalsDueTableProps {
  onReactivate: (row: RenewalDueRow, admittedOperations: string[]) => void;
  /** The server denied reactivation: the control is removed, not greyed. */
  hideReactivate?: boolean;
  /** Offline: the action cannot be sent and nothing is queued. */
  offline?: boolean;
}

/** Operator console: renewals due (control-plane facts only, no school content). */
export function RenewalsDueTable({ onReactivate, hideReactivate = false, offline = false }: RenewalsDueTableProps) {
  const pages = useKeysetPages(['saas-lifecycle', 'renewals-due'], fetchRenewalsDue);
  const { query } = pages;

  if (query.isPending) return <ListSkeleton label="Loading renewals due" />;
  if (query.isError) {
    return <ListError error={query.error} onRetry={() => void query.refetch()} testId="saas-renewals" />;
  }
  const rows = query.data.data;
  const admitted = query.data.admitted_operations ?? [];
  const canReactivate = !hideReactivate && isOperationAdmitted(admitted, SAAS_OPERATION.reactivate);

  if (rows.length === 0) {
    return (
      <Typography color="text.secondary" data-testid="saas-renewals-empty">
        No renewals are due.
      </Typography>
    );
  }

  return (
    <>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label="Renewals due">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Tenant</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">Current term</TableCell>
              <TableCell scope="col">Period ends</TableCell>
              <TableCell scope="col">Next term</TableCell>
              {canReactivate && <TableCell scope="col">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const status = subscriptionStatusLabel(row.status);
              const reactivatable = canReactivate && REACTIVATABLE_STATUSES.includes(row.status);
              return (
                <TableRow key={row.subscription_id}>
                  <TableCell scope="row">{row.tenant_name ?? row.tenant_id}</TableCell>
                  <TableCell>
                    <LifecycleStatusChip label={status.label} tone={status.tone} />
                  </TableCell>
                  <TableCell>{row.current_term_no ?? 'None'}</TableCell>
                  <TableCell>
                    <ZonedTime iso={row.current_period_end} timeZone={row.timezone} />
                  </TableCell>
                  <TableCell>{row.next_term_no}</TableCell>
                  {canReactivate && (
                    <TableCell>
                      {reactivatable && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => onReactivate(row, admitted)}
                          disabled={offline}
                          aria-label={`Reactivate ${row.tenant_name ?? row.tenant_id}`}
                          sx={{ minHeight: 48 }}
                        >
                          Reactivate
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <PageControls
        label="Renewals due"
        pageNumber={pages.pageNumber}
        hasNext={pages.hasNext}
        hasPrevious={pages.hasPrevious}
        onNext={pages.next}
        onPrevious={pages.previous}
      />
    </>
  );
}
