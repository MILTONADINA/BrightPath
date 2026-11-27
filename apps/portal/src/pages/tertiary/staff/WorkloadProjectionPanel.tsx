/**
 * US-88.8 / FR-017: current workload projection of one lecturer — exact
 * course count, teaching-credit total and weekly contact hours with the
 * effective rule version and the source rule versions. A refusal (another
 * school, no view capability) shows neither rows nor totals. No polling:
 * the projection is re-read on request or after a confirmed change.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { fetchLecturerWorkload, toStaffApiError } from '@/lib/api/tertiary-staff';
import { UUID_PATTERN, formatHundredths } from './staff-intent';
import { DeniedState, FormSkeleton, LiveResult, StaffErrorAlert } from './StaffStates';

export const workloadQueryKey = (organizationId: string, staffId: string) =>
  ['tertiary-staff', 'workload', organizationId, staffId] as const;

const PAGE_SIZES = [10, 25, 50, 100];

interface Props {
  organizationId: string;
  online: boolean;
  staffId: string;
  onStaffIdChange: (staffId: string) => void;
}

export function WorkloadProjectionPanel({ organizationId, online, staffId, onStaffIdChange }: Props) {
  const [draft, setDraft] = useState(staffId);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  useEffect(() => setDraft(staffId), [staffId]);
  const query = useQuery({
    queryKey: workloadQueryKey(organizationId, staffId),
    queryFn: () => fetchLecturerWorkload(organizationId, staffId),
    enabled: online && UUID_PATTERN.test(staffId),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    retry: false,
  });
  const error = query.error ? toStaffApiError(query.error) : null;

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!UUID_PATTERN.test(draft.trim())) return;
    setPage(0);
    onStaffIdChange(draft.trim());
  };

  const projection = query.data;
  const rows = projection?.assignments ?? [];
  const visible = rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  return (
    <Stack spacing={2}>
      <Box component="form" noValidate onSubmit={submit} aria-label="Read lecturer workload">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-start' }}>
          <TextField
            id="workload-staff-id"
            label="Lecturer staff id"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            size="small"
            fullWidth
          />
          <Button
            type="submit"
            variant="outlined"
            disabled={!online || !UUID_PATTERN.test(draft.trim())}
            sx={{ minHeight: 44, whiteSpace: 'nowrap' }}
          >
            Show workload
          </Button>
          {projection ? (
            <Button onClick={() => void query.refetch()} disabled={!online || query.isFetching} sx={{ minHeight: 44 }}>
              Refresh
            </Button>
          ) : null}
        </Stack>
      </Box>

      {query.isLoading && query.fetchStatus !== 'idle' ? <FormSkeleton rows={3} /> : null}
      {error?.kind === 'denied' ? <DeniedState title="Workload not available" /> : <StaffErrorAlert error={error} />}

      {projection && !error ? (
        <LiveResult>
          <Stack spacing={2} data-testid="workload-projection">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3}>
              <Typography>
                <strong>Courses:</strong> {projection.course_count}
              </Typography>
              <Typography>
                <strong>Teaching credits:</strong> {formatHundredths(projection.teaching_credit_hundredths)}
              </Typography>
              <Typography>
                <strong>Weekly contact hours:</strong> {formatHundredths(projection.contact_hundredths)}
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Effective rule version {projection.rule_version}; source rule versions{' '}
              {projection.source_rule_versions.length ? projection.source_rule_versions.join(', ') : 'none'}.
            </Typography>
            {rows.length === 0 ? (
              <Alert severity="info">No current assignments for this lecturer.</Alert>
            ) : (
              <TableContainer>
                <Table size="small" aria-label="Current assignments">
                  <TableHead>
                    <TableRow>
                      <TableCell scope="col">Assignment</TableCell>
                      <TableCell scope="col">Offering</TableCell>
                      <TableCell scope="col" align="right">Credits</TableCell>
                      <TableCell scope="col" align="right">Contact hours</TableCell>
                      <TableCell scope="col" align="right">Rule version</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visible.map((a) => (
                      <TableRow key={a.assignment_id}>
                        <TableCell>{a.assignment_id}</TableCell>
                        <TableCell>{a.offering_id}</TableCell>
                        <TableCell align="right">{formatHundredths(a.credit_hundredths)}</TableCell>
                        <TableCell align="right">{formatHundredths(a.contact_hundredths)}</TableCell>
                        <TableCell align="right">{a.rule_version}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <TablePagination
                  component="div"
                  count={rows.length}
                  page={page}
                  rowsPerPage={rowsPerPage}
                  rowsPerPageOptions={PAGE_SIZES}
                  onPageChange={(_, next) => setPage(next)}
                  onRowsPerPageChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setPage(0);
                  }}
                />
              </TableContainer>
            )}
          </Stack>
        </LiveResult>
      ) : null}
    </Stack>
  );
}
