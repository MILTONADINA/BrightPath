/**
 * Read-only activity register (BPA-ACTIVITIES D4). Lists activities through
 * the canonical backend API; choosing an activity scopes the schedule and
 * roster tabs to it. Renders no publish, withdraw or media control.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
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
import { PanelEmpty, PanelError, PanelSkeleton } from './ActivityPanelStates';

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

export async function fetchActivityPage(page: number, search: string): Promise<ActivityPage> {
  const response = await backendApi.get<ActivityPage>('/activities', {
    params: { page, limit: PAGE_SIZE, search: search || undefined },
  });
  return response.data;
}

interface Props {
  selectedId: string | null;
  onSelect: (activity: ActivitySummary) => void;
}

export default function ActivityRegister({ selectedId, onSelect }: Props) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['activities', 'register', page, search],
    queryFn: () => fetchActivityPage(page, search),
  });
  const total = query.data?.meta.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
        <PanelError
          message="Activities could not be loaded. Try again."
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {query.isLoading ? <PanelSkeleton label="Loading activities" /> : null}
      {query.data ? (
        <Paper variant="outlined">
          <Typography sx={{ px: 2, pt: 2 }} color="text.secondary">
            {query.data.data.length} of {total} matching activities
          </Typography>
          <Table size="small" aria-label="Activity register">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Open</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {query.data.data.map((activity) => (
                <TableRow key={activity.id} selected={activity.id === selectedId}>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>{activity.activity_name}</TableCell>
                  <TableCell>{activity.activity_type ?? 'Other'}</TableCell>
                  <TableCell>{activity.location ?? '-'}</TableCell>
                  <TableCell>{activity.status ?? 'active'}</TableCell>
                  <TableCell>
                    <Button
                      size="small"
                      onClick={() => onSelect(activity)}
                      aria-pressed={activity.id === selectedId}
                      aria-label={`Open schedule and roster for ${activity.activity_name}`}
                    >
                      {activity.id === selectedId ? 'Selected' : 'Open'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {query.data.data.length === 0 ? <PanelEmpty>No activities</PanelEmpty> : null}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 2 }}>
            <Pagination count={pageCount} page={page} onChange={(_event, value) => setPage(value)} />
          </Box>
        </Paper>
      ) : null}
    </Box>
  );
}
