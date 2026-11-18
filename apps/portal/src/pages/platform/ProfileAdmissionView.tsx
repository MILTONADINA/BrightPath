/**
 * Profile admission (feature 28, FR-006; Screen Requirements, Portal).
 *
 * Operator read view of the offline-recovery admission tuples in force and of
 * the caller's offline-recovery boundary statement. Read-only: admission
 * changes only through the signed release profile (ADR-007). Shows operation
 * ids and cohort ids only; no personal data. In FIRST_SCHOOL_PORTAL_V1 the
 * boundary statement reads "none" and no tuple is admitted.
 *
 * States: loading skeleton, empty ("no profile admitted"), error alert with
 * retry, and denied for callers without the audit/ops capability (the server
 * decides; the client never infers capability from a role label).
 */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  describeOfflineCapablePortion,
  fetchOfflineRecoveryAdmissions,
  fetchOfflineRecoveryBoundary,
  isOfflineRecoveryReadDenied,
} from '@/lib/api/offline-recovery';

const COLUMNS = [
  'Profile',
  'Country',
  'Institution type',
  'Operation id',
  'Evidence cohort',
  'Effective from',
  'Effective to',
  'Generation',
  'Status',
] as const;

const formatDate = (iso: string | null): string =>
  iso ? new Date(iso).toISOString().slice(0, 10) : 'open';

function BoundarySection() {
  const boundary = useQuery({
    queryKey: ['offline-recovery', 'boundary'],
    queryFn: fetchOfflineRecoveryBoundary,
    retry: false,
  });

  if (boundary.isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading boundary statement">
        <Skeleton variant="text" width="60%" />
        <Skeleton variant="text" width="40%" />
      </Box>
    );
  }
  if (boundary.isError || !boundary.data) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void boundary.refetch()}>
            Retry
          </Button>
        }
      >
        The offline-recovery boundary statement could not be loaded.
      </Alert>
    );
  }
  const data = boundary.data;
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5 }}>
      <Typography component="dt" sx={{ fontWeight: 600 }}>Profile</Typography>
      <Typography component="dd" sx={{ m: 0 }}>
        {data.profile_id} (generation {data.profile_generation})
      </Typography>
      <Typography component="dt" sx={{ fontWeight: 600 }}>Offline-capable portion</Typography>
      <Typography component="dd" sx={{ m: 0 }} data-testid="offline-capable-portion">
        {describeOfflineCapablePortion(data)}
      </Typography>
      <Typography component="dt" sx={{ fontWeight: 600 }}>Recovery point</Typography>
      <Typography component="dd" sx={{ m: 0 }}>
        {data.recovery_point === 'none' ? 'none' : 'server-acknowledged operations only'}
      </Typography>
      <Typography component="dt" sx={{ fontWeight: 600 }}>Evidence cohorts</Typography>
      <Typography component="dd" sx={{ m: 0 }}>
        {data.evidence_cohort_ids.length ? data.evidence_cohort_ids.join(', ') : 'none'}
      </Typography>
    </Box>
  );
}

function AdmissionsSection() {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const cursor = cursors[cursors.length - 1];
  const admissions = useQuery({
    queryKey: ['offline-recovery', 'admissions', cursor],
    queryFn: () => fetchOfflineRecoveryAdmissions(cursor),
    retry: false,
  });

  if (admissions.isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading admitted tuples">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} variant="rectangular" height={36} sx={{ mb: 1 }} />
        ))}
      </Box>
    );
  }
  if (admissions.isError) {
    if (isOfflineRecoveryReadDenied(admissions.error)) {
      return (
        <Alert severity="warning" role="status">
          You do not have the audit/ops capability needed to read profile admission.
        </Alert>
      );
    }
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void admissions.refetch()}>
            Retry
          </Button>
        }
      >
        Admitted tuples could not be loaded.
      </Alert>
    );
  }
  const rows = admissions.data?.data ?? [];
  if (rows.length === 0 && cursors.length === 1) {
    return (
      <Typography role="status" sx={{ py: 2 }}>
        no profile admitted
      </Typography>
    );
  }
  const nextCursor = admissions.data?.next_cursor ?? null;
  return (
    <Stack spacing={1}>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Admitted offline-recovery tuples">
          <caption>Admitted offline-recovery tuples (operation ids and cohort ids only)</caption>
          <TableHead>
            <TableRow>
              {COLUMNS.map((column) => (
                <TableCell key={column} scope="col" component="th">
                  {column}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((t) => (
              <TableRow
                key={`${t.profile_id}|${t.country_code}|${t.institution_type}|${t.catalogue_operation_id}|${t.profile_generation}`}
              >
                <TableCell>{t.profile_id}</TableCell>
                <TableCell>{t.country_code}</TableCell>
                <TableCell>{t.institution_type}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace' }}>{t.catalogue_operation_id}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace' }}>{t.evidence_cohort_id}</TableCell>
                <TableCell>{formatDate(t.effective_from)}</TableCell>
                <TableCell>{formatDate(t.effective_to)}</TableCell>
                <TableCell>{t.profile_generation}</TableCell>
                <TableCell>
                  {/* Text label, never colour alone. */}
                  <Chip
                    size="small"
                    variant="outlined"
                    color={t.stale ? 'warning' : 'default'}
                    label={t.stale ? 'Stale: cohort superseded' : 'Current'}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Stack direction="row" spacing={1}>
        <Button
          variant="outlined"
          disabled={cursors.length === 1}
          onClick={() => setCursors((prev) => prev.slice(0, -1))}
        >
          Previous page
        </Button>
        <Button
          variant="outlined"
          disabled={!nextCursor}
          onClick={() => nextCursor && setCursors((prev) => [...prev, nextCursor])}
        >
          Next page
        </Button>
      </Stack>
    </Stack>
  );
}

export default function ProfileAdmissionView() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: { xs: 2, md: 3 } }}>
      <Box>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>
          Profile admission
        </Typography>
        <Typography color="text.secondary">
          Offline-recovery operations admitted by the release profile in force. Read-only; admission
          changes only through the signed release profile.
        </Typography>
      </Box>
      <Paper variant="outlined" component="section" aria-labelledby="boundary-heading" sx={{ p: 2 }}>
        <Typography id="boundary-heading" component="h2" variant="h6" sx={{ mb: 1 }}>
          Boundary statement
        </Typography>
        <BoundarySection />
      </Paper>
      <Paper variant="outlined" component="section" aria-labelledby="admissions-heading" sx={{ p: 2 }}>
        <Typography id="admissions-heading" component="h2" variant="h6" sx={{ mb: 1 }}>
          Admitted tuples
        </Typography>
        <AdmissionsSection />
      </Paper>
    </Box>
  );
}
