/** Feature 91 FR-023: accommodation requests of the current school. No list shows a reason. */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Box,
  Button,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { listRequests } from '@/lib/api/tvet-accommodations';
import { NewRequestDialog } from './NewRequestDialog';
import { ReadFailure } from './read-failure';
import { RequestDetailDialog } from './RequestDetailDialog';

export default function AccommodationRequestsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  const projection = useCapabilityProjection();
  // Presentation only: the server decides every entry and approval.
  const mayApprove =
    projection.status === 'ready' && projection.admitted.has('tvet.competency.accommodation.approve');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const requests = useInfiniteQuery({
    queryKey: ['tvet-accommodations', 'requests', school],
    queryFn: ({ pageParam }) => listRequests(school ?? '', pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    enabled: Boolean(school),
    retry: false,
  });
  const rows = requests.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap={2}
      >
        <Typography variant="h5" component="h1">
          Assessment accommodations
        </Typography>
        {mayApprove && school && (
          <Button variant="contained" sx={{ minHeight: 48 }} onClick={() => setCreating(true)}>
            New request
          </Button>
        )}
      </Stack>
      {!school && <Typography role="alert">No school is selected for this account.</Typography>}
      {school && requests.isPending && <Skeleton height={120} />}
      {requests.isError && (
        <ReadFailure error={requests.error} onRetry={() => void requests.refetch()} />
      )}
      {requests.isSuccess && rows.length === 0 && (
        <Typography>No accommodation requests yet.</Typography>
      )}
      <List>
        {rows.map((row) => (
          <ListItem
            key={row.id}
            divider
            secondaryAction={
              <Button
                sx={{ minHeight: 48 }}
                aria-label={`View request of ${row.student_name}`}
                onClick={() => setOpenId(row.id)}
              >
                View
              </Button>
            }
          >
            <ListItemText
              primary={row.student_name}
              secondary={
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  {row.approved ? (
                    <CheckCircleIcon fontSize="small" />
                  ) : (
                    <HourglassEmptyIcon fontSize="small" />
                  )}
                  {`${row.approved ? 'Approved' : 'Waiting for approval'} · ${row.unit_key} · ${row.accommodation_key}`}
                </Box>
              }
            />
          </ListItem>
        ))}
      </List>
      {requests.hasNextPage && (
        <Button sx={{ minHeight: 48 }} onClick={() => void requests.fetchNextPage()}>
          Show more
        </Button>
      )}
      {creating && school && (
        <NewRequestDialog school={school} onClose={() => setCreating(false)} />
      )}
      {openId && school && (
        <RequestDetailDialog
          school={school}
          id={openId}
          mayApprove={mayApprove}
          onClose={() => setOpenId(null)}
        />
      )}
    </Box>
  );
}
