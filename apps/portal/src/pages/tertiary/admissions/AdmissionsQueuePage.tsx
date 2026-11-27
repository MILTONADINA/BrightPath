/**
 * Admissions queue (feature 84, FR-002): paginated cases with text + icon
 * status chips, filters by programme, status and the caller's own conflict,
 * and a conflict badge. States: loading skeleton, empty ("No applications"),
 * error with retry, denied. No auto-refresh (low data).
 */
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  CASE_STATUSES,
  admissionsKeys,
  fetchQueue,
  isDenied,
  type QueueFilters,
} from './admissions-api';
import {
  AdmissionStatusChip,
  ConflictBadge,
  DeniedState,
  EmptyState,
  LoadingRows,
  RetryError,
} from './AdmissionStates';
import { caseStatusLabel } from './AdmissionStates.helpers';

const NO_FILTERS: QueueFilters = { offeringId: '', status: '', conflicted: '' };

export default function AdmissionsQueuePage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [filters, setFilters] = useState<QueueFilters>(NO_FILTERS);
  // Keyset trail: cursors[i] is the `after` value that loads page i.
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const after = cursors[cursors.length - 1];

  const queue = useQuery({
    queryKey: admissionsKeys.queue(organizationId ?? '', filters, after),
    enabled: Boolean(organizationId),
    queryFn: () => fetchQueue(organizationId as string, filters, after),
    refetchOnWindowFocus: false,
    retry: (count, error) => !isDenied(error) && count < 2,
  });

  const changeFilter = (patch: Partial<QueueFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setCursors([null]);
  };

  if (!organizationId) {
    return <Alert severity="warning">No school is selected for this account.</Alert>;
  }

  const offerings = queue.data?.offerings ?? [];
  const rows = queue.data?.data ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h4" component="h1">
          Admissions queue
        </Typography>
        <Typography color="text.secondary">
          Applications awaiting a human, conflict-checked decision.
        </Typography>
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} component="form" aria-label="Filters">
        <TextField
          select
          label="Programme"
          size="small"
          value={filters.offeringId}
          onChange={(e) => changeFilter({ offeringId: e.target.value })}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">All programmes</MenuItem>
          {offerings.map((o) => (
            <MenuItem key={o.id} value={o.id}>
              {o.title} ({o.programme_ref})
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Status"
          size="small"
          value={filters.status}
          onChange={(e) => changeFilter({ status: e.target.value })}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">All statuses</MenuItem>
          {CASE_STATUSES.map((s) => (
            <MenuItem key={s} value={s}>
              {caseStatusLabel(s)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="My conflicts"
          size="small"
          value={filters.conflicted}
          onChange={(e) =>
            changeFilter({ conflicted: e.target.value as QueueFilters['conflicted'] })
          }
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">All applications</MenuItem>
          <MenuItem value="false">Without my conflict</MenuItem>
          <MenuItem value="true">With my conflict</MenuItem>
        </TextField>
      </Stack>

      {queue.isLoading ? (
        <LoadingRows label="Loading applications" />
      ) : queue.isError ? (
        isDenied(queue.error) ? (
          <DeniedState message="You do not have access to the admissions queue." />
        ) : (
          <RetryError
            message="The applications could not be loaded."
            onRetry={() => void queue.refetch()}
          />
        )
      ) : rows.length === 0 ? (
        <EmptyState message="No applications" />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Admission applications">
            <TableHead>
              <TableRow>
                <TableCell>Applicant reference</TableCell>
                <TableCell>Programme</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Submitted</TableCell>
                <TableCell>Conflict</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>
                    <Link
                      component={RouterLink}
                      to={
                        row.enrolment_id
                          ? `/tertiary/admissions/${row.id}?enrolment=${row.enrolment_id}`
                          : `/tertiary/admissions/${row.id}`
                      }
                    >
                      {row.applicant_ref}
                    </Link>
                  </TableCell>
                  <TableCell>{row.programme_title ?? row.programme_ref ?? 'Unknown programme'}</TableCell>
                  <TableCell>
                    <AdmissionStatusChip family="case" value={row.status} />
                  </TableCell>
                  <TableCell>{new Date(row.submitted_at).toLocaleDateString()}</TableCell>
                  <TableCell>{row.reviewer_conflicted ? <ConflictBadge /> : 'None'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Stack direction="row" spacing={2} justifyContent="flex-end">
        <Button
          variant="outlined"
          disabled={cursors.length <= 1}
          onClick={() => setCursors((prev) => prev.slice(0, -1))}
        >
          Previous page
        </Button>
        <Button
          variant="outlined"
          disabled={!queue.data?.next_cursor}
          onClick={() => {
            const next = queue.data?.next_cursor;
            if (next) setCursors((prev) => [...prev, next]);
          }}
        >
          Next page
        </Button>
      </Stack>
    </Box>
  );
}
