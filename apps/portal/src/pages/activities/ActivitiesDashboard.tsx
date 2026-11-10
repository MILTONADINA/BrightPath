/**
 * Activities Dashboard (BPA-ACTIVITIES D4, features/feature-03-activities.md).
 * Staff-only, read-only register through the canonical backend API.
 * Publication of results, recognition and media is disabled in this release
 * (FR-007), so this page renders no publish, withdraw or media control.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';

const PAGE_SIZE = 25;

export interface ActivitySummary {
  id: string;
  activity_name: string;
  activity_type?: string | null;
  status?: string | null;
  location?: string | null;
}

export interface ActivityPage {
  data: ActivitySummary[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
}

export async function fetchActivityPage(
  page: number,
  search: string,
): Promise<ActivityPage> {
  const response = await backendApi.get<ActivityPage>('/activities', {
    params: { page, limit: PAGE_SIZE, search: search || undefined },
  });
  return response.data;
}

export default function ActivitiesDashboard() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['activities', 'register', page, search],
    queryFn: () => fetchActivityPage(page, search),
  });

  const total = query.data?.meta.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 2 }}>
      <Typography variant="h5" component="h1">
        Activities
      </Typography>

      <Alert severity="info">
        Publication of results, recognition and media is disabled in this
        release. Activity records stay private to the school.
      </Alert>

      <TextField
        label="Search activities"
        size="small"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        sx={{ maxWidth: 360 }}
      />

      {query.isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          Activities could not be loaded. Try again.
        </Alert>
      ) : null}

      {query.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={32} />
        </Box>
      ) : null}

      {query.data ? (
        <Paper variant="outlined">
          <Typography sx={{ px: 2, pt: 2 }} color="text.secondary">
            {query.data.data.length} of {total} matching activities
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {query.data.data.map((activity) => (
                <TableRow key={activity.id}>
                  <TableCell>{activity.activity_name}</TableCell>
                  <TableCell>{activity.activity_type ?? 'Other'}</TableCell>
                  <TableCell>{activity.location ?? '-'}</TableCell>
                  <TableCell>{activity.status ?? 'active'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {query.data.data.length === 0 ? (
            <Typography sx={{ p: 3, textAlign: 'center' }} color="text.secondary">
              No activities
            </Typography>
          ) : null}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 2 }}>
            <Pagination
              count={pageCount}
              page={page}
              onChange={(_event, value) => setPage(value)}
            />
          </Box>
        </Paper>
      ) : null}
    </Box>
  );
}
