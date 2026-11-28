/**
 * Applications queue (reviewer / registrar), feature 04 Screen Requirements.
 * States: loading; empty ("No applications"); error with retry; denied; state
 * filter; each row shows state, freshness and "evidence changed since review".
 * Keyset pages of at most 100 rows from GET /admissions/applications.
 */
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  ADMISSIONS_APPLICATION_STATES,
  listAdmissionsApplications,
  type AdmissionsApplicationState,
} from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES, displayStateLabel, formatInstant } from './components/admissions-messages';
import { EmptyState, NoSchoolState, OnlineOnlyNotice, ReadGate } from './components/AdmissionsStatus';
import { admissionsTargetSx } from './components/AdmissionsStatus.helpers';
import { ADMISSIONS_PATHS } from './components/ApplicationNav.helpers';
import { useAdmissionsOrganization, useAdmissionsRead } from './components/useAdmissionsRead';

const PAGE_SIZE = 25;

export default function ApplicationsQueue() {
  const organizationId = useAdmissionsOrganization();
  const [state, setState] = useState<AdmissionsApplicationState | ''>('');
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const cursor = cursors[cursors.length - 1];

  const read = useAdmissionsRead(
    organizationId
      ? () => listAdmissionsApplications({
          organizationId, state: state || undefined, cursor, limit: PAGE_SIZE,
        })
      : null,
    [organizationId, state, cursor],
  );

  const rows = read.data?.data ?? [];
  const anyChanged = rows.some((row) => row.evidence_changed_since_review === true);

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>Applications</Typography>
      <OnlineOnlyNotice />
      {!organizationId ? <NoSchoolState /> : (
        <>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <FormControl sx={{ minWidth: 220 }} size="medium">
              <InputLabel id="admissions-state-filter-label">State</InputLabel>
              <Select
                labelId="admissions-state-filter-label"
                id="admissions-state-filter"
                label="State"
                value={state}
                onChange={(event) => {
                  setState(event.target.value as AdmissionsApplicationState | '');
                  setCursors([null]);
                }}
              >
                <MenuItem value="">All states</MenuItem>
                {ADMISSIONS_APPLICATION_STATES.map((value) => (
                  <MenuItem key={value} value={value}>{value.replace(/_/g, ' ').toLowerCase()}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button variant="outlined" onClick={read.reload} sx={admissionsTargetSx}>Refresh</Button>
          </Stack>
          <ReadGate status={read.status} error={read.error} onRetry={read.reload}>
            {rows.length === 0 ? <EmptyState message={ADMISSIONS_MESSAGES.emptyApplications} /> : (
              <>
                {anyChanged ? (
                  <Alert severity="warning" role="status" sx={{ mb: 2 }}>
                    {ADMISSIONS_MESSAGES.evidenceChangedLong}
                  </Alert>
                ) : null}
                <Box sx={{ overflowX: 'auto' }}>
                  <Table aria-label="Applications">
                    <TableHead>
                      <TableRow>
                        <TableCell>Application</TableCell>
                        <TableCell>State</TableCell>
                        <TableCell>Outcome so far</TableCell>
                        <TableCell>Version</TableCell>
                        <TableCell>Evidence</TableCell>
                        <TableCell>Last changed</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 260 }}>
                            <Link component={RouterLink} to={ADMISSIONS_PATHS.review(row.id)}>
                              {row.id}
                            </Link>
                          </TableCell>
                          <TableCell>{row.state}</TableCell>
                          <TableCell>{displayStateLabel(row.display_state)}</TableCell>
                          <TableCell>{row.version}</TableCell>
                          <TableCell>
                            {row.evidence_changed_since_review === true ? (
                              <Chip color="warning" variant="outlined" label={ADMISSIONS_MESSAGES.evidenceChanged} />
                            ) : row.evidence_changed_since_review === false ? 'Unchanged since review' : 'Not reviewed yet'}
                          </TableCell>
                          <TableCell>
                            <time dateTime={row.updated_at}>{formatInstant(row.updated_at)}</time>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </>
            )}
            <Stack direction="row" spacing={2} sx={{ mt: 2 }} component="nav" aria-label="Pages">
              <Button
                onClick={() => setCursors((c) => c.slice(0, -1))}
                disabled={cursors.length <= 1}
                sx={admissionsTargetSx}
              >
                Previous page
              </Button>
              <Button
                onClick={() => {
                  const next = read.data?.meta.nextCursor;
                  if (next) setCursors((c) => [...c, next]);
                }}
                disabled={!read.data?.meta.hasMore || !read.data?.meta.nextCursor}
                sx={admissionsTargetSx}
              >
                Next page
              </Button>
            </Stack>
          </ReadGate>
        </>
      )}
    </Box>
  );
}
