/**
 * Feature 06 FR-014 and FR-015 (J088, J104): hostels, rooms and allocations.
 * The accommodation charge is money and is not offered here.
 */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { LoadError } from '@/components/school-record/LoadError';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { actionFailure } from '@/lib/api/school-record-errors';
import { listHostels, setHostelActive, type Hostel } from '@/lib/api/tertiary-accommodation';
import { CreateHostelForm } from './CreateHostelForm';
import { HostelAllocations } from './HostelAllocations';
import { HostelRooms } from './HostelRooms';
import { HOSTELS_KEY, useHostelAction } from './useHostelAction';

export default function TertiaryHostelsPage() {
  const canManage = useIsOperationAdmitted('tertiary.hostel.manage');
  const canAllocate = useIsOperationAdmitted('tertiary.hostel.allocate');
  const canRecordResidency = useIsOperationAdmitted('tertiary.hostel.residency');
  const [chosen, setChosen] = useState('');
  const action = useHostelAction();
  const hostels = useInfiniteQuery({
    queryKey: [...HOSTELS_KEY, 'list'],
    queryFn: ({ pageParam }) => listHostels(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  const rows: Hostel[] = hostels.data?.pages.flatMap((page) => page.data) ?? [];
  const hostel = rows.find((row) => row.id === chosen);

  return (
    <Box
      sx={{
        maxWidth: 720,
        mx: 'auto',
        p: { xs: 1, sm: 3 },
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      <Typography variant="h5" component="h1">
        Hostels
      </Typography>
      {hostels.isError && <LoadError error={hostels.error} retry={() => void hostels.refetch()} />}
      {hostels.isLoading && <CircularProgress aria-label="Loading" />}
      {hostels.isSuccess && rows.length === 0 && <Typography>No hostels yet.</Typography>}
      {rows.length > 0 && (
        <TextField
          select
          label="Hostel"
          value={chosen}
          onChange={(event) => setChosen(event.target.value)}
        >
          {rows.map((row) => (
            <MenuItem key={row.id} value={row.id} sx={{ minHeight: 48 }}>
              {row.hostel_name} ({row.hostel_code}){row.is_active ? '' : ', retired'}
            </MenuItem>
          ))}
        </TextField>
      )}
      {hostels.hasNextPage && (
        <Button onClick={() => void hostels.fetchNextPage()} sx={{ minHeight: 48 }}>
          More hostels
        </Button>
      )}
      {hostel && (
        <>
          <Typography>
            {hostel.total_rooms} rooms, {hostel.total_capacity} beds,{' '}
            {hostel.is_active ? 'active' : 'retired'}
          </Typography>
          {action.isError && (
            <Alert severity="error" role="alert">
              {actionFailure(action.error)}
            </Alert>
          )}
          {canManage && (
            <Button
              variant="outlined"
              disabled={action.isPending}
              onClick={() => action.mutate(() => setHostelActive(hostel.id, !hostel.is_active))}
              sx={{ minHeight: 48 }}
            >
              {hostel.is_active ? 'Retire hostel' : 'Reopen hostel'}
            </Button>
          )}
          <HostelRooms key={`rooms-${hostel.id}`} hostelId={hostel.id} canManage={canManage} />
          <HostelAllocations
            key={`beds-${hostel.id}`}
            hostelId={hostel.id}
            canAllocate={canAllocate}
            canRecordResidency={canRecordResidency}
          />
        </>
      )}
      {canManage && <CreateHostelForm />}
    </Box>
  );
}
